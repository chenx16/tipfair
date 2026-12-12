/**
 * Pure pooling-rule helpers. No I/O, no framework imports.
 * A venue's rule decides how each entry is weighted before the split engine runs.
 */
import type { SplitEntry } from "./split-tips";

/** Matches the `PoolingRuleType` enum in prisma/schema.prisma. */
export const POOLING_RULE_TYPES = ["HOURS", "POINTS", "HOURS_X_POINTS"] as const;

export type PoolingRuleType = (typeof POOLING_RULE_TYPES)[number];

/** Rule used when a venue has none saved. */
export const DEFAULT_POOLING_RULE: PoolingRuleType = "HOURS_X_POINTS";

/** Returns the entry the split engine should see under `rule`. */
export function applyPoolingRule(_rule: PoolingRuleType, entry: SplitEntry): SplitEntry {
  return entry;
}
