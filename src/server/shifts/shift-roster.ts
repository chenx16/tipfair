import type { Role } from "@/lib/split/split-tips";
import { isPoolEligible } from "@/lib/split/tip-pool-rule";
import { requireRole } from "../auth/require-role";
import type { Prisma } from "../generated/prisma/client";
import { getPrisma } from "../prisma";
import { SHIFT_MANAGER_ROLES } from "./shift-access";

/**
 * A venue member as a shift sees them: role, job role points and the supervisor flag. Only
 * pool-eligible members (STAFF, not supervisor) can be picked; see isPoolEligible (#27).
 */
export interface RosterMember {
  membershipId: string;
  name: string;
  /** Their membership role, read from the database and passed to the split engine (#61). */
  role: Role;
  /** Their StaffRole's id, or null when none is assigned (decides the set-aside group, #32). */
  staffRoleId: string | null;
  /** Their StaffRole's name, e.g. "Server", or null when none is assigned. */
  staffRoleName: string | null;
  /** Role points; 1 (hours-only) when no StaffRole is assigned. */
  points: number;
  /** Their job role is marked supervisor: kept out of the tip pool (#27). */
  supervisor: boolean;
}

/**
 * Every member of the venue with their role and supervisor flag, so preview and approve can
 * explain why a manager, owner or supervisor is refused (#27). OWNER or MANAGER only.
 */
export async function listShiftRoster(venueId: string): Promise<RosterMember[]> {
  const membership = await requireRole(venueId, SHIFT_MANAGER_ROLES);
  return readShiftRoster(getPrisma(), membership.venueId);
}

/**
 * Every member of the venue, read with the given client (e.g. inside approve's transaction).
 * No role check: the caller must already have called requireRole for this venue.
 */
export async function readShiftRoster(
  db: Prisma.TransactionClient,
  venueId: string,
): Promise<RosterMember[]> {
  const staff = await db.membership.findMany({
    where: { venueId, removedAt: null },
    select: {
      id: true,
      role: true,
      staffRoleId: true,
      user: { select: { name: true, email: true } },
      staffRole: { select: { name: true, points: true, isSupervisor: true } },
    },
    orderBy: { createdAt: "asc" },
  });
  return staff.map((member) => ({
    membershipId: member.id,
    role: member.role,
    name: member.user.name ?? member.user.email,
    staffRoleId: member.staffRoleId ?? null,
    staffRoleName: member.staffRole?.name ?? null,
    points: member.staffRole ? member.staffRole.points.toNumber() : 1,
    supervisor: member.staffRole?.isSupervisor ?? false,
  }));
}

/** The members a manager may pick for a shift (pool-eligible only). OWNER or MANAGER only. */
export async function listPoolStaff(venueId: string): Promise<RosterMember[]> {
  return (await listShiftRoster(venueId)).filter(isPoolEligible);
}
