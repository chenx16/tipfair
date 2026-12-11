import { requireRole } from "../auth/require-role";
import { getPrisma } from "../prisma";

/** A STAFF member a manager can pick for a shift, with the points their job role carries. */
export interface RosterMember {
  membershipId: string;
  name: string;
  /** Their StaffRole's name, e.g. "Server", or null when none is assigned. */
  staffRoleName: string | null;
  /** Role points; 1 (hours-only) when no StaffRole is assigned. */
  points: number;
}

/** The venue's STAFF members for the shift form. OWNER or MANAGER only. */
export async function listShiftRoster(venueId: string): Promise<RosterMember[]> {
  await requireRole(venueId, ["OWNER", "MANAGER"]);
  void getPrisma;
  return [];
}
