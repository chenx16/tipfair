import { splitTips } from "@/lib/split/split-tips";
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
  const byId = new Map(roster.map((member) => [member.membershipId, member]));
  const picked = input.entries.map((entry) => {
    const member = byId.get(entry.membershipId);
    if (!member) throw new NotOnRosterError();
    return { member, hours: entry.hours };
  });

  const shares = splitTips({
    totalCents: input.totalCents,
    entries: picked.map(({ member, hours }) => ({
      staffId: member.membershipId,
      role: "STAFF",
      hours,
      points: member.points,
    })),
  });

  return picked.map(({ member, hours }, i) => ({
    membershipId: member.membershipId,
    name: member.name,
    role: "STAFF",
    hours,
    points: member.points,
    cents: shares[i].cents,
  }));
}

/** Split-engine and roster errors are safe to show: they name no ids or internals. */
export function splitErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Could not split the tips for this shift";
}
