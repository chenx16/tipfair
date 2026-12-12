import { z } from "zod";

/** Validates the owner's "pooling rule" form. Stub: #26 AC1 (red). */
export const poolingRuleSchema = z.object({
  type: z.string(),
});

export type PoolingRuleInput = z.output<typeof poolingRuleSchema>;
