import type { PoolingRuleType } from "@/lib/split/pooling-rule";
import type { PreviewRow } from "../shift-preview-state";
import { ShiftSplitError, type ShiftSplitInput } from "./shift-split";

/** One saved entry of an approved shift, with its saved share. */
export interface SavedEntry {
  membershipId: string;
  name: string;
  hours: number;
  /** The points the rule used when the shift was approved (copied into ShiftEntry). */
  points: number;
  cents: number;
}

/** An approved shift as a correction sees it. */
export interface SavedShift {
  id: string;
  /** YYYY-MM-DD. */
  date: string;
  totalCents: number;
  /** The rule that split it; null for shifts approved before #29. */
  ruleType: PoolingRuleType | null;
  /** Shift.updatedAt, ISO: a correction refuses to save if it changed since the preview. */
  version: string;
  entries: SavedEntry[];
}

/** What an audit row records for a shift, before or after a correction. */
export interface ShiftSnapshot {
  totalCents: number;
  entries: { membershipId: string; hours: number; cents: number }[];
}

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

/**
 * Recalculates an approved shift with a corrected total and hours, under the shift's own rule
 * and the points saved in its entries (never the venue's current rule or job-role points).
 */
export function recalculateShift(saved: SavedShift, input: ShiftSplitInput): PreviewRow[] {
  void saved;
  void input;
  return [];
}

/** The audit snapshot of a saved shift. */
export function savedSnapshot(saved: SavedShift): ShiftSnapshot {
  void saved;
  return { totalCents: 0, entries: [] };
}

/** The audit snapshot of a recalculated shift. */
export function correctedSnapshot(totalCents: number, rows: PreviewRow[]): ShiftSnapshot {
  void totalCents;
  void rows;
  return { totalCents: 0, entries: [] };
}
