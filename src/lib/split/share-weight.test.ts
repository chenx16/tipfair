import { describe, expect, it } from "vitest";
import { entryWeight, formatWeight, shareWeights } from "./share-weight";

describe("entryWeight (#29 AC2)", () => {
  it("HOURS_X_POINTS: hours × points (6h × 0.5 → 3)", () => {
    expect(entryWeight("HOURS_X_POINTS", { hours: 6, points: 0.5 })).toBe(BigInt(30000));
  });

  it("HOURS: points count as 1 (6h → 6)", () => {
    expect(entryWeight("HOURS", { hours: 6, points: 1 })).toBe(BigInt(60000));
  });

  it("POINTS: anyone who worked counts 1 hour (6h × 0.5 → 0.5)", () => {
    expect(entryWeight("POINTS", { hours: 6, points: 0.5 })).toBe(BigInt(5000));
  });

  it("is exact for 2-decimal hours and points (6.5h × 0.75 → 4.875)", () => {
    expect(entryWeight("HOURS_X_POINTS", { hours: 6.5, points: 0.75 })).toBe(BigInt(48750));
  });

  it("gives 0 for 0 hours under every rule", () => {
    for (const rule of ["HOURS", "POINTS", "HOURS_X_POINTS"] as const) {
      expect(entryWeight(rule, { hours: 0, points: 1 })).toBe(BigInt(0));
    }
  });
});

describe("formatWeight (#29 AC2)", () => {
  it.each([
    [BigInt(0), "0.00"],
    [BigInt(30000), "3.00"],
    [BigInt(5000), "0.50"],
    [BigInt(48750), "4.875"],
    [BigInt(1), "0.0001"],
    [BigInt(1234567), "123.4567"],
  ])("formats %s as %s", (weight, text) => {
    expect(formatWeight(weight)).toBe(text);
  });
});

describe("shareWeights (#29 AC2)", () => {
  it("returns my weight and the shift's total weight (Server 6h × 1, Busser 4h × 0.5)", () => {
    const sam = { hours: 6, points: 1 };
    const ben = { hours: 4, points: 0.5 };
    expect(shareWeights("HOURS_X_POINTS", sam, [sam, ben])).toEqual({
      weight: "6.00",
      totalWeight: "8.00",
    });
  });

  it("uses the shift's rule: under POINTS the same shift weighs 1 and 0.5", () => {
    const sam = { hours: 6, points: 1 };
    const ben = { hours: 4, points: 0.5 };
    expect(shareWeights("POINTS", ben, [sam, ben])).toEqual({
      weight: "0.50",
      totalWeight: "1.50",
    });
  });
});
