/**
 * Pure pooling-rule helpers. No I/O, no framework imports.
 * A venue's rule decides how each entry is weighted before the split engine runs.
 */
import type { SplitEntry } from "./split-tips";

/** Matches the `PoolingRuleType` enum in prisma/schema.prisma. */
export const POOLING_RULE_TYPES = ["HOURS", "POINTS", "HOURS_X_POINTS"] as const;

export type PoolingRuleType = (typeof POOLING_RULE_TYPES)[number];

/** Plain-language name and description of each rule, for owners and managers. */
export const POOLING_RULE_LABELS: Record<PoolingRuleType, { label: string; description: string }> =
  {
    HOURS: {
      label: "Hours only",
      description: "Shares follow hours worked; every job role counts the same.",
    },
    POINTS: {
      label: "Role points only",
      description: "Everyone who worked shares by their job role's points; hours don't matter.",
    },
    HOURS_X_POINTS: {
      label: "Hours × role points",
      description: "Shares follow hours worked times the job role's points.",
    },
  };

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
