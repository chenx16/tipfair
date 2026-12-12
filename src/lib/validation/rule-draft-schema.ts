import type { PoolingRuleType } from "@/lib/split/pooling-rule";

/** A rule draft as the builder's Approve form submits it, validated (#32). */
export interface RuleDraftInput {
  type: PoolingRuleType;
  /** Points per job-role id. */
  points: Record<string, number>;
  setAside: { staffRoleId: string; percent: number } | null;
}

/** Result of parsing the Approve form. */
export type RuleDraftParse =
  { success: true; data: RuleDraftInput } | { success: false; message: string };

/**
 * Parses the builder's Approve form: `type`, `points.<staffRoleId>` for each job role, and
 * `setAsideRoleId` + `setAsidePercent` (both empty for no set-aside).
 */
export function parseRuleDraftForm(formData: FormData): RuleDraftParse {
  void formData;
  return { success: false, message: "" };
}
