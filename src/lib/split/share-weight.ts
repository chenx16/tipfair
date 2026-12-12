/**
 * Pure helpers for a staff member's share breakdown (#29): weight and total weight under the
 * pooling rule that split the shift. No I/O. Weights are exact integers in hundredths × hundredths.
 */
import { applyPoolingRule, type PoolingRuleType } from "./pooling-rule";
import { weightOf } from "./split-tips";

/** Hours and points as saved on a shift entry. */
export interface WeightInput {
  hours: number;
  points: number;
}

/** Weights are in hundredths × hundredths: 4 implied decimals. */
const SCALE = BigInt(10000);

/** Exact weight of an entry under `rule`, in hundredths × hundredths (6h × 0.5 → 30000). */
export function entryWeight(rule: PoolingRuleType, entry: WeightInput): bigint {
  const ruled = applyPoolingRule(rule, {
    staffId: "",
    role: "STAFF",
    hours: entry.hours,
    points: entry.points,
  });
  return weightOf(ruled);
}

/** Formats an exact weight with 2 decimals, or more only when needed: 30000 → "3.00", 48750 → "4.875". */
export function formatWeight(weight: bigint): string {
  const whole = weight / SCALE;
  const fraction = (weight % SCALE)
    .toString()
    .padStart(4, "0")
    .replace(/0{1,2}$/, "");
  return `${whole}.${fraction.length < 2 ? fraction.padEnd(2, "0") : fraction}`;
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
  const total = all.reduce((acc, entry) => acc + entryWeight(rule, entry), BigInt(0));
  return { weight: formatWeight(entryWeight(rule, mine)), totalWeight: formatWeight(total) };
}
