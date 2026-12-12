import { describe, expect, it } from "vitest";
import { isPoolEligible, TIP_POOL_EXCLUSION_MESSAGE } from "./tip-pool-rule";

describe("isPoolEligible (#27: managers, owners and supervisors stay out of the pool)", () => {
  it("lets STAFF who are not supervisors share in the pool", () => {
    expect(isPoolEligible({ role: "STAFF", supervisor: false })).toBe(true);
  });

  it.each([
    { role: "STAFF", supervisor: true },
    { role: "MANAGER", supervisor: false },
    { role: "OWNER", supervisor: false },
    { role: "MANAGER", supervisor: true },
  ] as const)("keeps $role (supervisor: $supervisor) out of the pool", (candidate) => {
    expect(isPoolEligible(candidate)).toBe(false);
  });

  it("explains the rule in plain words", () => {
    expect(TIP_POOL_EXCLUSION_MESSAGE).toMatch(/managers, owners and supervisors/i);
    expect(TIP_POOL_EXCLUSION_MESSAGE).toMatch(/tip-pool rule/);
  });
});
