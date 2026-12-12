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
}

/** The newest shares to show; full history by week and month comes in S2-5. */
const LIMIT = 50;

/**
 * The signed-in user's own shares on APPROVED shifts, newest first. Draft shifts never show,
 * and the user id comes from the session, never from the client.
 */
export async function listMyApprovedShares(): Promise<MyShare[]> {
  const user = await requireUser();
  const shares = await getPrisma().shiftShare.findMany({
    where: { membership: { userId: user.id }, shift: { status: "APPROVED" } },
    select: {
      amountCents: true,
      leftoverCents: true,
      shift: { select: { id: true, date: true, venue: { select: { name: true } } } },
    },
    orderBy: [{ shift: { date: "desc" } }, { createdAt: "desc" }],
    take: LIMIT,
  });
  return shares.map(({ amountCents, leftoverCents, shift }) => ({
    shiftId: shift.id,
    venueName: shift.venue.name,
    date: shift.date.toISOString().slice(0, 10),
    amountCents,
    leftoverCents,
  }));
}
