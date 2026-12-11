import { requireRole } from "../auth/require-role";
import { getPrisma } from "../prisma";
import { SHIFT_MANAGER_ROLES } from "./shift-access";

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
  const membership = await requireRole(venueId, SHIFT_MANAGER_ROLES);
  const staff = await getPrisma().membership.findMany({
    where: { venueId: membership.venueId, role: "STAFF" },
    select: {
      id: true,
      user: { select: { name: true, email: true } },
      staffRole: { select: { name: true, points: true } },
    },
    orderBy: { createdAt: "asc" },
  });
  return staff.map((member) => ({
    membershipId: member.id,
    name: member.user.name ?? member.user.email,
    staffRoleName: member.staffRole?.name ?? null,
    points: member.staffRole ? member.staffRole.points.toNumber() : 1,
  }));
}
