import { describe, expect, it } from "vitest";
import { poolingRuleSchema } from "./pooling-rule-schema";

describe("poolingRuleSchema (#26 AC1: owner chooses a rule type)", () => {
  it.each(["HOURS", "POINTS", "HOURS_X_POINTS"])("accepts %s", (type) => {
    expect(poolingRuleSchema.parse({ type })).toEqual({ type });
  });

  it.each(["", "hours", "OWNER", "HOURS_PLUS_TIPS", null, undefined])("rejects %s", (type) => {
    const result = poolingRuleSchema.safeParse({ type });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("Choose a pooling rule");
  });

  it("drops unknown fields such as a venueId", () => {
    expect(poolingRuleSchema.parse({ type: "HOURS", venueId: "venue-b" })).toEqual({
      type: "HOURS",
    });
  });
});
