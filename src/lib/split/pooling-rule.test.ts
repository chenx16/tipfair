import { describe, expect, it } from "vitest";
import { applyPoolingRule, POOLING_RULE_TYPES, type PoolingRuleType } from "./pooling-rule";
import { splitTips, type SplitEntry } from "./split-tips";

/** Sample shift: Sam (Server 1.0) 6h and Ben (Busser 0.5) 4h. */
const SAM: SplitEntry = { staffId: "sam", role: "STAFF", hours: 6, points: 1 };
const BEN: SplitEntry = { staffId: "ben", role: "STAFF", hours: 4, points: 0.5 };

function splitUnder(rule: PoolingRuleType, totalCents: number, entries: SplitEntry[]): number[] {
  return splitTips({
    totalCents,
    entries: entries.map((entry) => applyPoolingRule(rule, entry)),
  }).map((share) => share.cents);
}

describe("applyPoolingRule (#26 AC4: each rule type on a sample shift)", () => {
  it("HOURS: every role counts as 1 point, so $100 over 6h / 4h is $60.00 / $40.00", () => {
    expect(splitUnder("HOURS", 10000, [SAM, BEN])).toEqual([6000, 4000]);
  });

  it("POINTS: hours do not matter once worked, so Server 1.0 / Busser 0.5 is $66.67 / $33.33", () => {
    expect(splitUnder("POINTS", 10000, [SAM, BEN])).toEqual([6667, 3333]);
  });

  it("HOURS_X_POINTS: weight is hours × points (6 vs 2), so $75.00 / $25.00", () => {
    expect(splitUnder("HOURS_X_POINTS", 10000, [SAM, BEN])).toEqual([7500, 2500]);
  });

  it("HOURS reports 1 point for every entry", () => {
    expect(applyPoolingRule("HOURS", BEN)).toEqual({ ...BEN, points: 1 });
  });

  it.each(POOLING_RULE_TYPES)("%s: an entry with 0 hours gets 0 cents", (rule) => {
    const idle: SplitEntry = { staffId: "zoe", role: "STAFF", hours: 0, points: 1 };
    expect(splitUnder(rule, 10000, [SAM, idle, BEN])[1]).toBe(0);
  });

  it.each(
    POOLING_RULE_TYPES.flatMap((rule) =>
      [1, 9999, 12345, 100001].map((totalCents) => ({ rule, totalCents })),
    ),
  )("$rule: shares sum to the total ($totalCents cents)", ({ rule, totalCents }) => {
    const entries: SplitEntry[] = [
      SAM,
      BEN,
      { staffId: "sky", role: "STAFF", hours: 5.5, points: 1.25 },
      { staffId: "ada", role: "STAFF", hours: 3, points: 0.75 },
    ];
    const cents = splitUnder(rule, totalCents, entries);
    expect(cents.reduce((acc, c) => acc + c, 0)).toBe(totalCents);
  });

  it.each(POOLING_RULE_TYPES)("%s: negative hours are still rejected by the engine", (rule) => {
    const bad: SplitEntry = { staffId: "neg", role: "STAFF", hours: -2, points: 1 };
    expect(() => splitUnder(rule, 10000, [SAM, bad])).toThrow(/Hours must not be negative/);
  });

  it("does not mutate the entry it is given", () => {
    const entry = { ...BEN };
    applyPoolingRule("HOURS", entry);
    applyPoolingRule("POINTS", entry);
    expect(entry).toEqual(BEN);
  });
});
