import type { Role } from "@/lib/split/split-tips";
import { requireRole } from "../auth/require-role";
import type { Prisma } from "../generated/prisma/client";
import { getPrisma } from "../prisma";
import { SHIFT_MANAGER_ROLES } from "./shift-access";

/** A STAFF member a manager can pick for a shift, with the points their job role carries. */
export interface RosterMember {
  membershipId: string;
  name: string;
  /** Their membership role, read from the database and passed to the split engine (#61). */
  role: Role;
  /** Their StaffRole's name, e.g. "Server", or null when none is assigned. */
  staffRoleName: string | null;
  /** Role points; 1 (hours-only) when no StaffRole is assigned. */
  points: number;
  /** Their job role is marked supervisor: kept out of the tip pool (#27). */
  supervisor: boolean;
}

/** The venue's STAFF members for the shift form. OWNER or MANAGER only. */
export async function listShiftRoster(venueId: string): Promise<RosterMember[]> {
  const membership = await requireRole(venueId, SHIFT_MANAGER_ROLES);
  return readShiftRoster(getPrisma(), membership.venueId);
}

/**
 * The venue's STAFF members, read with the given client (e.g. inside approve's transaction).
 * No role check: the caller must already have called requireRole for this venue.
 */
export async function readShiftRoster(
  db: Prisma.TransactionClient,
  venueId: string,
): Promise<RosterMember[]> {
  const staff = await db.membership.findMany({
    where: { venueId, role: "STAFF" },
    select: {
      id: true,
      role: true,
      user: { select: { name: true, email: true } },
      staffRole: { select: { name: true, points: true } },
    },
    orderBy: { createdAt: "asc" },
  });
  return staff.map((member) => ({
    membershipId: member.id,
    role: member.role,
    name: member.user.name ?? member.user.email,
    staffRoleName: member.staffRole?.name ?? null,
    points: member.staffRole ? member.staffRole.points.toNumber() : 1,
  }));
}

/** The members a manager may pick for a shift (pool-eligible only). OWNER or MANAGER only. */
export async function listPoolStaff(venueId: string): Promise<RosterMember[]> {
  return listShiftRoster(venueId);
}
