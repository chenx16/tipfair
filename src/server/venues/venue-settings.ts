import { DEFAULT_POOLING_RULE, type PoolingRuleType } from "@/lib/split/pooling-rule";
import { requireRole } from "../auth/require-role";
import { ForbiddenError, NotSignedInError } from "../auth/role-guard";
import { getPrisma } from "../prisma";

export interface VenueSettingsData {
  venueId: string;
  venueName: string;
  /** Only the OWNER may change the rule or roles; managers read them. */
  canEdit: boolean;
  ruleType: PoolingRuleType;
  /** Points as strings (Decimal), for display and client components. */
  /** isSupervisor: members with this role are kept out of the tip pool (#27). */
  staffRoles: Array<{ id: string; name: string; points: string; isSupervisor: boolean }>;
  /** The saved set-aside: one job role keeps a percentage of each shift's tips (#32). */
  setAside: { staffRoleId: string; staffRoleName: string; percent: number } | null;
}

export type VenueSettingsPage = { status: "ok"; data: VenueSettingsData } | { status: "forbidden" };

/**
 * The pooling settings page of a venue: its rule and job roles. OWNER edits, MANAGER reads;
 * STAFF, other venues and signed-out users get "forbidden" and no data.
 */
export async function getVenueSettingsPage(venueId: string): Promise<VenueSettingsPage> {
  let viewer;
  try {
    viewer = await requireRole(venueId, ["OWNER", "MANAGER"]);
  } catch (error) {
    if (error instanceof ForbiddenError || error instanceof NotSignedInError) {
      return { status: "forbidden" };
    }
    throw error;
  }

  const venue = await getPrisma().venue.findUnique({
    where: { id: viewer.venueId },
    select: {
      name: true,
      poolingRule: {
        select: {
          type: true,
          setAsidePercent: true,
          setAsideStaffRole: { select: { id: true, name: true, isSupervisor: true } },
        },
      },
      staffRoles: {
        select: { id: true, name: true, points: true, isSupervisor: true },
        orderBy: [{ points: "desc" }, { name: "asc" }],
      },
    },
  });
  if (!venue) return { status: "forbidden" };

  return {
    status: "ok",
    data: {
      venueId: viewer.venueId,
      venueName: venue.name,
      canEdit: viewer.role === "OWNER",
      ruleType: venue.poolingRule?.type ?? DEFAULT_POOLING_RULE,
      staffRoles: venue.staffRoles.map((r) => ({
        id: r.id,
        name: r.name,
        points: r.points.toString(),
        isSupervisor: r.isSupervisor,
      })),
      setAside: setAsideOf(venue.poolingRule),
    },
  };
}

type SavedRule = {
  setAsidePercent?: number | null;
  setAsideStaffRole?: { id: string; name: string; isSupervisor?: boolean } | null;
} | null;

/**
 * The saved set-aside, or null when no role or percent is saved, or when its role is now a
 * supervisor: then it no longer applies (readSetAside ignores it too), and approving the
 * builder's draft clears it (#32 security review Low 3).
 */
function setAsideOf(rule: SavedRule): VenueSettingsData["setAside"] {
  const role = rule?.setAsideStaffRole;
  const percent = rule?.setAsidePercent;
  if (!role || role.isSupervisor || percent === null || percent === undefined) return null;
  return { staffRoleId: role.id, staffRoleName: role.name, percent };
}
