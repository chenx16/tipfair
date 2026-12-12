import { DEFAULT_POOLING_RULE, type PoolingRuleType } from "@/lib/split/pooling-rule";
import { requireRole } from "../auth/require-role";
import { getPrisma } from "../prisma";

/** Who may read a venue's pooling rule. An exact list: see requireRole. */
export const RULE_READER_ROLES = ["OWNER", "MANAGER"] as const;

/**
 * The venue's saved pooling rule type, or the default when none is saved.
 * OWNER or MANAGER of the venue only.
 */
export async function loadPoolingRuleType(venueId: string): Promise<PoolingRuleType> {
  const membership = await requireRole(venueId, RULE_READER_ROLES);
  const rule = await getPrisma().poolingRule.findUnique({
    where: { venueId: membership.venueId },
    select: { type: true },
  });
  return rule?.type ?? DEFAULT_POOLING_RULE;
}
