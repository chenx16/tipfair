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

/**
 * Returns the entry the split engine should see under `rule` (weight = hours × points):
 * - HOURS: every role counts as 1 point.
 * - POINTS: anyone who worked (hours > 0) counts as 1 hour; other hours pass through, so 0
 *   still gets 0 and negative hours are still rejected by the engine.
 * - HOURS_X_POINTS: unchanged.
 * Returns a new object; never mutates `entry`.
 */
export function applyPoolingRule(rule: PoolingRuleType, entry: SplitEntry): SplitEntry {
  switch (rule) {
    case "HOURS":
      return { ...entry, points: 1 };
    case "POINTS":
      return { ...entry, hours: entry.hours > 0 ? 1 : entry.hours };
    case "HOURS_X_POINTS":
      return { ...entry };
  }
}
