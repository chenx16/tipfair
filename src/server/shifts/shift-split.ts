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

/** Thrown when a submitted row is not one of the venue's STAFF members. */
export class NotOnRosterError extends Error {
  constructor() {
    super("Pick each staff member from this venue's staff list");
    this.name = "NotOnRosterError";
  }
}

/**
 * Splits a shift by hours × role points. Points and names come from the venue's roster,
 * never from the client. Pure: no I/O.
 */
export function computeShiftSplit(roster: RosterMember[], input: ShiftSplitInput): PreviewRow[] {
  void roster;
  void input;
  return [];
}
