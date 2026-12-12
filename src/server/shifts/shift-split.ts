import { applyPoolingRule, type PoolingRuleType } from "@/lib/split/pooling-rule";
import { splitWithSetAside } from "@/lib/split/set-aside";
import { weightOf } from "@/lib/split/split-tips";
import { isPoolEligible, TIP_POOL_EXCLUSION_MESSAGE } from "@/lib/split/tip-pool-rule";
import type { PreviewRow } from "../shift-preview-state";
import type { RosterMember } from "./shift-roster";

/** One submitted row: a picked membership and its hours. */
export interface ShiftSplitEntry {
  membershipId: string;
  hours: number;
}

export interface ShiftSplitInput {
  totalCents: number;
  entries: ShiftSplitEntry[];
}

/** A split problem the manager can fix. Its message is fixed text, safe to show. */
export class ShiftSplitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ShiftSplitError";
  }
}

/** Thrown when a submitted row is not one of the venue's STAFF members. */
export class NotOnRosterError extends ShiftSplitError {
  constructor() {
    super("Pick each staff member from this venue's staff list");
    this.name = "NotOnRosterError";
  }
}

/** Thrown when there are tips to split but no one has any weight (hours × points). */
export class NoWeightError extends ShiftSplitError {
  constructor() {
    super("Every weight is zero: enter hours for at least one staff member");
    this.name = "NoWeightError";
  }
}

/** Thrown when a submitted row is a MANAGER, OWNER or supervisor (federal tip-pool rule, #27). */
export class TipPoolExcludedError extends ShiftSplitError {
  constructor() {
    super(TIP_POOL_EXCLUSION_MESSAGE);
    this.name = "TipPoolExcludedError";
  }
}

/** A set-aside that applied to a split: who was in the group and how many cents it got (#32). */
export interface AppliedSetAside {
  staffRoleName: string;
  percent: number;
  cents: number;
  /** The memberships in the set-aside group, in row order. */
  membershipIds: string[];
}

/** A split's rows, and the set-aside if one applied. */
export interface ShiftSplit {
  rows: PreviewRow[];
  setAside: AppliedSetAside | null;
}

/** The venue's set-aside as split needs it (see VenueSetAside). */
export interface SetAsideSetting {
  staffRoleId: string;
  staffRoleName: string;
  percent: number;
}

const GENERIC_SPLIT_ERROR = "Could not split the tips for this shift";

/**
 * Splits a shift under the venue's pooling rule (see applyPoolingRule). Points and names come
 * from the venue's roster, never from the client. Rows show the real hours and the points the
 * rule used (1 under HOURS). Pure: no I/O.
 */
export function computeShiftSplit(
  roster: RosterMember[],
  input: ShiftSplitInput,
  rule: PoolingRuleType,
): PreviewRow[] {
  return splitShift(roster, input, rule, null).rows;
}

/**
 * Splits a shift like computeShiftSplit, with the venue's set-aside (#32): members whose job
 * role is the set-aside role share its percentage; the rest is split by the rule. The result
 * says whether the set-aside applied (someone in the role and someone else both had weight).
 */
export function splitShift(
  roster: RosterMember[],
  input: ShiftSplitInput,
  rule: PoolingRuleType,
  setAside: SetAsideSetting | null,
): ShiftSplit {
  const byId = new Map(roster.map((member) => [member.membershipId, member]));
  const picked = input.entries.map((entry) => {
    const member = byId.get(entry.membershipId);
    if (!member) throw new NotOnRosterError();
    if (!isPoolEligible(member)) throw new TipPoolExcludedError();
    const ruled = applyPoolingRule(rule, {
      staffId: member.membershipId,
      // The membership's real role: the engine refuses MANAGER/OWNER entries (defence in depth).
      role: member.role,
      hours: entry.hours,
      points: member.points,
    });
    return { member, hours: entry.hours, ruled };
  });
  const totalWeight = picked.reduce((acc, { ruled }) => acc + ruled.hours * ruled.points, 0);
  if (input.totalCents > 0 && totalWeight === 0) throw new NoWeightError();

  const group = setAside
    ? picked.filter(({ member }) => member.staffRoleId === setAside.staffRoleId)
    : [];
  const groupIds = new Set(group.map(({ member }) => member.membershipId));
  const { shares, setAsideCents } = splitWithSetAside(
    { totalCents: input.totalCents, entries: picked.map(({ ruled }) => ruled) },
    setAside ? { percent: setAside.percent, staffIds: groupIds } : null,
  );
  const hasWeight = ({ ruled }: (typeof picked)[number]): boolean => weightOf(ruled) > BigInt(0);
  const applied =
    setAside !== null &&
    group.some(hasWeight) &&
    picked.some((entry) => !groupIds.has(entry.member.membershipId) && hasWeight(entry));

  const rows = picked.map(({ member, hours, ruled }, i) => ({
    membershipId: member.membershipId,
    name: member.name,
    role: member.role,
    hours,
    points: ruled.points,
    cents: shares[i].cents,
    leftoverCents: shares[i].leftoverCents,
  }));
  return {
    rows,
    setAside:
      applied && setAside
        ? {
            staffRoleName: setAside.staffRoleName,
            percent: setAside.percent,
            cents: setAsideCents,
            membershipIds: group.map(({ member }) => member.membershipId),
          }
        : null,
  };
}

/**
 * The message to show for a failed split. Only our own ShiftSplitError messages are shown;
 * anything else (e.g. split-engine messages, which name staff ids) gets a generic message.
 */
export function splitErrorMessage(error: unknown): string {
  return error instanceof ShiftSplitError ? error.message : GENERIC_SPLIT_ERROR;
}

/**
 * A fingerprint of a previewed split: who gets a share, with which points and how many cents.
 * The preview hands it to the approve form; approve recomputes the split and refuses if the
 * fingerprint differs, so the saved shares always match the table the manager checked (#61).
 */
export function previewFingerprint(rows: PreviewRow[], setAside?: AppliedSetAside | null): string {
  const aside = setAside
    ? `|set-aside:${setAside.percent}:${setAside.membershipIds.join(",")}`
    : "";
  return (
    rows.map(({ membershipId, points, cents }) => `${membershipId}:${points}:${cents}`).join("|") +
    aside
  );
}
