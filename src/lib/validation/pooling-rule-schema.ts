import { z } from "zod";
import { POOLING_RULE_TYPES } from "@/lib/split/pooling-rule";

/** Validates the owner's "pooling rule" form. Unknown fields (e.g. a venueId) are dropped. */
export const poolingRuleSchema = z.object({
  type: z.enum(POOLING_RULE_TYPES, { error: "Choose a pooling rule" }),
});

export type PoolingRuleInput = z.output<typeof poolingRuleSchema>;
