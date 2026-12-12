import { requireRole } from "../auth/require-role";
import type { Prisma } from "../generated/prisma/client";
import { getPrisma } from "../prisma";
import { RULE_READER_ROLES } from "./pooling-rule";

/** A venue's saved set-aside: one job role keeps a percentage of each shift's tips (#32). */
export interface VenueSetAside {
  staffRoleId: string;
  staffRoleName: string;
  percent: number;
}

/**
 * The venue's set-aside, read with the given client (e.g. inside approve's transaction); null
 * when none is saved, or when its job role is marked supervisor (no share at all, #27).
 * No role check: the caller must already have called requireRole for this venue.
 */
export async function readSetAside(
  db: Prisma.TransactionClient,
  venueId: string,
): Promise<VenueSetAside | null> {
  const rule = await db.poolingRule.findUnique({
    where: { venueId },
    select: {
      setAsidePercent: true,
      setAsideStaffRole: { select: { id: true, name: true, isSupervisor: true } },
    },
  });
  const role = rule?.setAsideStaffRole;
  if (!role || role.isSupervisor || rule.setAsidePercent === null) return null;
  return { staffRoleId: role.id, staffRoleName: role.name, percent: rule.setAsidePercent };
}

/** The venue's set-aside for the shift preview. OWNER or MANAGER of the venue only. */
export async function loadSetAside(venueId: string): Promise<VenueSetAside | null> {
  const membership = await requireRole(venueId, RULE_READER_ROLES);
  return readSetAside(getPrisma(), membership.venueId);
}
