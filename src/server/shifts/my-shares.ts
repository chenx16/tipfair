import { applyPoolingRule, type PoolingRuleType } from "@/lib/split/pooling-rule";
import { setAsideApplies } from "@/lib/split/set-aside";
import { shareWeights } from "@/lib/split/share-weight";
import { MAX_PAGE, SHARES_PAGE_SIZE, type ShareFilter } from "@/lib/validation/share-filter-schema";
import type { Prisma } from "../generated/prisma/client";
import { requireUser } from "../auth/current-user";
import { getPrisma } from "../prisma";

/** One of the signed-in user's shares on an approved shift. */
export interface MyShare {
  shiftId: string;
  venueName: string;
  /** Shift date, YYYY-MM-DD. */
  date: string;
  amountCents: number;
  /** Cents of the share that came from leftover rounding (0 or 1). */
  leftoverCents: number;
  /** The shift's total tips in cents. */
  totalCents: number;
  /** Your hours on the shift (null if your entry is missing). */
  hours: number | null;
  /** The points the rule used for you (null if your entry is missing). */
  points: number | null;
  /** Your weight under the shift's rule, e.g. "6.00"; null if the rule was not recorded. */
  weight: string | null;
  /** Sum of everyone's weight on the shift; null if the rule was not recorded. */
  totalWeight: string | null;
  /** The shift's set-aside percent; null when none applied (#32). */
  setAsidePercent: number | null;
  /** You were in the set-aside group: your weight is out of your group's total (#32). */
  inSetAside: boolean;
}

// Shares per page (#74; defined with the page param so components can import it without Prisma).
export { SHARES_PAGE_SIZE };

/**
 * The signed-in user's own shares on APPROVED shifts, newest first, each with its breakdown
 * (#29). Draft shifts never show, and the user id comes from the session, never from the
 * client. Coworkers' entries are read only to sum the total weight; only the sum is returned.
 * `filter` (#72, parsed by `parseShareFilter`) narrows the query on the server; `page` (#74,
 * 1-based) picks which SHARES_PAGE_SIZE shares to return.
 */
export async function listMyApprovedShares(filter: ShareFilter = {}, page = 1): Promise<MyShare[]> {
  const user = await requireUser();
  const shares = await getPrisma().shiftShare.findMany({
    where: shareWhere(user.id, filter),
    select: {
      membershipId: true,
      amountCents: true,
      leftoverCents: true,
      shift: {
        select: {
          id: true,
          date: true,
          totalCents: true,
          ruleType: true,
          setAsidePercent: true,
          venue: { select: { name: true } },
          // Everyone's hours and points, only to add up the total weight: never returned.
          entries: { select: { membershipId: true, hours: true, points: true, inSetAside: true } },
        },
      },
    },
    // The id tiebreak keeps the order total, so pages never overlap or skip a share (#74).
    orderBy: [{ shift: { date: "desc" } }, { createdAt: "desc" }, { id: "desc" }],
    skip: (validPage(page) - 1) * SHARES_PAGE_SIZE,
    take: SHARES_PAGE_SIZE,
  });
  return shares.map(({ membershipId, amountCents, leftoverCents, shift }) => {
    const entries = shift.entries.map((entry) => ({
      membershipId: entry.membershipId,
      hours: entry.hours.toNumber(),
      points: entry.points.toNumber(),
      inSetAside: entry.inSetAside,
    }));
    const mine = entries.find((entry) => entry.membershipId === membershipId);
    // Only a set-aside that applied to this shift counts (#32 security review Low 2): a
    // correction can take the group's hours to 0, which splits the whole total normally.
    const setAsidePercent =
      shift.setAsidePercent !== null && shift.setAsidePercent !== undefined && shift.ruleType
        ? appliedPercent(shift.ruleType, shift.setAsidePercent, entries)
        : null;
    // With a set-aside (#32), each side is split on its own: weigh against your side only.
    const side =
      mine && setAsidePercent !== null
        ? entries.filter((entry) => entry.inSetAside === mine.inSetAside)
        : entries;
    const weights = mine && shift.ruleType ? shareWeights(shift.ruleType, mine, side) : null;
    return {
      shiftId: shift.id,
      venueName: shift.venue.name,
      date: shift.date.toISOString().slice(0, 10),
      amountCents,
      leftoverCents,
      totalCents: shift.totalCents,
      hours: mine?.hours ?? null,
      points: mine?.points ?? null,
      weight: weights?.weight ?? null,
      totalWeight: weights?.totalWeight ?? null,
      setAsidePercent,
      inSetAside: mine?.inSetAside ?? false,
    };
  });
}

/** `page` if it is a whole number from 1 to MAX_PAGE, else 1 (callers should parse it first). */
function validPage(page: number): number {
  return Number.isInteger(page) && page >= 1 && page <= MAX_PAGE ? page : 1;
}

/** How many of the user's own approved shares match `filter` (#74), for the pager. */
export async function countMyApprovedShares(filter: ShareFilter = {}): Promise<number> {
  const user = await requireUser();
  return getPrisma().shiftShare.count({ where: shareWhere(user.id, filter) });
}

/**
 * The query for the user's own approved shares, narrowed by `filter`. The venue goes through
 * the user's own membership, so another venue's id matches nothing.
 */
function shareWhere(userId: string, filter: ShareFilter): Prisma.ShiftShareWhereInput {
  const where: Prisma.ShiftShareWhereInput = {
    membership: filter.venueId ? { userId, venueId: filter.venueId } : { userId },
    shift:
      filter.from || filter.to
        ? { status: "APPROVED", date: dateRange(filter.from, filter.to) }
        : { status: "APPROVED" },
  };
  if (filter.minCents !== undefined || filter.maxCents !== undefined) {
    where.amountCents = {
      ...(filter.minCents !== undefined && { gte: filter.minCents }),
      ...(filter.maxCents !== undefined && { lte: filter.maxCents }),
    };
  }
  return where;
}

/** Shift dates from `from` up to and including `to` (both YYYY-MM-DD, UTC). */
function dateRange(from?: string, to?: string): Prisma.DateTimeFilter {
  const range: Prisma.DateTimeFilter = {};
  if (from) range.gte = new Date(`${from}T00:00:00.000Z`);
  if (to) {
    const next = new Date(`${to}T00:00:00.000Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    range.lt = next;
  }
  return range;
}

/** The set-aside percent if it applied to these entries under the rule, else null. */
function appliedPercent(
  rule: PoolingRuleType,
  percent: number,
  entries: { membershipId: string; hours: number; points: number; inSetAside: boolean }[],
): number | null {
  const ruled = entries.map((entry) =>
    applyPoolingRule(rule, {
      staffId: entry.membershipId,
      role: "STAFF",
      hours: entry.hours,
      points: entry.points,
    }),
  );
  const group = new Set(entries.filter((e) => e.inSetAside).map((e) => e.membershipId));
  return setAsideApplies(ruled, group) ? percent : null;
}
