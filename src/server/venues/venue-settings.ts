import type { PoolingRuleType } from "@/lib/split/pooling-rule";
import { requireRole } from "../auth/require-role";

export interface VenueSettingsData {
  venueId: string;
  venueName: string;
  /** Only the OWNER may change the rule or roles; managers read them. */
  canEdit: boolean;
  ruleType: PoolingRuleType;
  /** Points as strings (Decimal), for display and client components. */
  staffRoles: Array<{ id: string; name: string; points: string }>;
}

export type VenueSettingsPage = { status: "ok"; data: VenueSettingsData } | { status: "forbidden" };

/** The settings page of a venue. Stub: #26 AC7 (red). */
export async function getVenueSettingsPage(venueId: string): Promise<VenueSettingsPage> {
  await requireRole(venueId, ["OWNER", "MANAGER"]);
  return { status: "forbidden" };
}
