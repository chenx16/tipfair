import type { PoolingRuleType } from "@/lib/split/pooling-rule";
import type { PreviewRow } from "../shift-preview-state";
import type { RosterMember } from "./shift-roster";
import {
  ShiftSplitError,
  splitShift,
  type AppliedSetAside,
  type ShiftSplit,
  type ShiftSplitInput,
} from "./shift-split";

/** One saved entry of an approved shift, with its saved share. */
export interface SavedEntry {
  membershipId: string;
  name: string;
  hours: number;
  /** The points the rule used when the shift was approved (copied into ShiftEntry). */
  points: number;
  cents: number;
  /** In the set-aside group when the shift was approved (#32). */
  inSetAside: boolean;
}

/** An approved shift as a correction sees it. */
export interface SavedShift {
  id: string;
  /** YYYY-MM-DD. */
  date: string;
  totalCents: number;
  /** The rule that split it; null for shifts approved before #29. */
  ruleType: PoolingRuleType | null;
  /** The set-aside percent it was split with; null when none applied (#32). */
  setAsidePercent: number | null;
  /** Shift.updatedAt, ISO: a correction refuses to save if it changed since the preview. */
  version: string;
  entries: SavedEntry[];
}

/** What an audit row records for a shift, before or after a correction. */
// A type alias, not an interface: Prisma's Json input accepts it (interfaces lack an index signature).
export type ShiftSnapshot = {
  totalCents: number;
  entries: { membershipId: string; hours: number; cents: number }[];
  /** The set-aside that applied, or null (#32 security review Low 2). */
  setAside: { percent: number; cents: number } | null;
};

/** The shift has no saved rule (approved before #29), so it can't be recalculated the same way. */
export class NoRuleRecordedError extends ShiftSplitError {
  constructor() {
    super("This shift was approved before pooling rules were recorded, so it can't be corrected.");
    this.name = "NoRuleRecordedError";
  }
}

/** The corrected rows are not exactly the shift's staff members. */
export class CorrectionMembersError extends ShiftSplitError {
  constructor() {
    super("Enter hours for each staff member on this shift, and no one else.");
    this.name = "CorrectionMembersError";
  }
}

/** The caller worked this shift: someone else must correct it (security review Low 1, #31). */
export class OwnShiftError extends ShiftSplitError {
  constructor() {
    super("You worked this shift, so another manager or the owner must correct it.");
    this.name = "OwnShiftError";
  }
}

/** Throws OwnShiftError if `callerMembershipId` has an entry on the shift. */
export function assertNotOwnShift(saved: SavedShift, callerMembershipId: string): void {
  if (saved.entries.some((entry) => entry.membershipId === callerMembershipId)) {
    throw new OwnShiftError();
  }
}

/**
 * Recalculates an approved shift with a corrected total and hours, under the shift's own rule
 * and the points saved in its entries (never the venue's current rule or job-role points).
 */
export function recalculateShift(saved: SavedShift, input: ShiftSplitInput): PreviewRow[] {
  return recalculateShiftSplit(saved, input).rows;
}

/** Marks the saved set-aside group in the rebuilt roster; never a real job-role id. */
const SAVED_SET_ASIDE = "saved-set-aside";

/**
 * Like recalculateShift, with the shift's saved set-aside (#32): the entries saved as in the
 * set-aside keep sharing its percentage. Returns the split (rows and the applied set-aside).
 */
export function recalculateShiftSplit(saved: SavedShift, input: ShiftSplitInput): ShiftSplit {
  if (!saved.ruleType) throw new NoRuleRecordedError();
  const savedIds = new Set(saved.entries.map((entry) => entry.membershipId));
  const sameMembers =
    input.entries.length === savedIds.size &&
    input.entries.every((entry) => savedIds.has(entry.membershipId));
  if (!sameMembers) throw new CorrectionMembersError();

  // The shift's own members as they were when it was approved: pool-eligible STAFF with the
  // points copied into their entries, and the saved set-aside group. Later role or job-role
  // changes do not rewrite history.
  const roster: RosterMember[] = saved.entries.map((entry) => ({
    membershipId: entry.membershipId,
    name: entry.name,
    role: "STAFF",
    staffRoleId: entry.inSetAside ? SAVED_SET_ASIDE : null,
    staffRoleName: null,
    points: entry.points,
    supervisor: false,
  }));
  const setAside =
    saved.setAsidePercent === null
      ? null
      : {
          staffRoleId: SAVED_SET_ASIDE,
          staffRoleName: "Set-aside",
          percent: saved.setAsidePercent,
        };
  return splitShift(roster, input, saved.ruleType, setAside);
}

/** The audit snapshot of a saved shift. */
export function savedSnapshot(saved: SavedShift): ShiftSnapshot {
  return {
    totalCents: saved.totalCents,
    entries: saved.entries.map(({ membershipId, hours, cents }) => ({
      membershipId,
      hours,
      cents,
    })),
    setAside: savedSetAside(saved),
  };
}

/** The audit snapshot of a recalculated shift. */
export function correctedSnapshot(
  totalCents: number,
  rows: PreviewRow[],
  setAside: AppliedSetAside | null = null,
): ShiftSnapshot {
  return {
    totalCents,
    entries: rows.map(({ membershipId, hours, cents }) => ({ membershipId, hours, cents })),
    setAside: setAside ? { percent: setAside.percent, cents: setAside.cents } : null,
  };
}

/**
 * The set-aside the saved shift was split with, rebuilt from its saved total and hours (the
 * split is deterministic, so this is what approve or the last correction saved).
 */
function savedSetAside(saved: SavedShift): ShiftSnapshot["setAside"] {
  if (saved.setAsidePercent === null || !saved.ruleType) return null;
  const { setAside } = recalculateShiftSplit(saved, {
    totalCents: saved.totalCents,
    entries: saved.entries.map(({ membershipId, hours }) => ({ membershipId, hours })),
  });
  return setAside ? { percent: setAside.percent, cents: setAside.cents } : null;
}
