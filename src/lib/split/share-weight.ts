/**
 * Pure helpers for a staff member's share breakdown (#29): weight and total weight under the
 * pooling rule that split the shift. No I/O. Weights are exact integers in hundredths × hundredths.
 */
import type { PoolingRuleType } from "./pooling-rule";

/** Hours and points as saved on a shift entry. */
export interface WeightInput {
  hours: number;
  points: number;
}

/** Exact weight of an entry under `rule`, in hundredths × hundredths (6h × 0.5 → 30000). */
export function entryWeight(rule: PoolingRuleType, entry: WeightInput): bigint {
  void rule;
  void entry;
  return BigInt(0);
}

/** Formats an exact weight with 2 decimals, or more only when needed: 30000 → "3.00", 48750 → "4.875". */
export function formatWeight(weight: bigint): string {
  void weight;
  return "";
}

/** A member's weight and the shift's total weight, formatted. */
export interface ShareWeights {
  weight: string;
  totalWeight: string;
}

/** Weight of `mine` and the sum over `all` (which includes `mine`) under `rule`. */
export function shareWeights(
  rule: PoolingRuleType,
  mine: WeightInput,
  all: WeightInput[],
): ShareWeights {
  void rule;
  void mine;
  void all;
  return { weight: "", totalWeight: "" };
}
