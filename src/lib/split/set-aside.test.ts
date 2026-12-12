import { describe, expect, it } from "vitest";
import { setAsideApplies, splitWithSetAside } from "./set-aside";
import { splitTipsDetailed, type SplitEntry } from "./split-tips";

function staff(staffId: string, hours: number, points = 1): SplitEntry {
  return { staffId, role: "STAFF", hours, points };
}

// Two servers (6h, 4h) and two bartenders (6h, 4h), $400.00.
const SHIFT = {
  totalCents: 40000,
  entries: [staff("s1", 6), staff("b1", 6), staff("s2", 4), staff("b2", 4)],
};
const BAR = { percent: 10, staffIds: new Set(["b1", "b2"]) };

describe("splitWithSetAside (#32 set-aside)", () => {
  it("without a set-aside, splits exactly like the engine", () => {
    expect(splitWithSetAside(SHIFT, null)).toEqual({
      shares: splitTipsDetailed(SHIFT),
      setAsideCents: 0,
    });
  });

  it("gives the role its percentage, split by weight; the rest goes to everyone else", () => {
    const { shares, setAsideCents } = splitWithSetAside(SHIFT, BAR);

    expect(setAsideCents).toBe(4000);
    expect(shares).toEqual([
      { staffId: "s1", cents: 21600, leftoverCents: 0 }, // 6/10 of 36000
      { staffId: "b1", cents: 2400, leftoverCents: 0 }, // 6/10 of 4000
      { staffId: "s2", cents: 14400, leftoverCents: 0 },
      { staffId: "b2", cents: 1600, leftoverCents: 0 },
    ]);
  });

  it("rounds the set-aside down and keeps the sum exact", () => {
    const { shares, setAsideCents } = splitWithSetAside({ ...SHIFT, totalCents: 10001 }, BAR);

    expect(setAsideCents).toBe(1000);
    expect(shares.reduce((acc, s) => acc + s.cents, 0)).toBe(10001);
  });

  it("uses the role's weights inside the group (points count under hours × points)", () => {
    const { shares } = splitWithSetAside(
      { totalCents: 10000, entries: [staff("s1", 5), staff("b1", 5, 1), staff("b2", 5, 0.5)] },
      { percent: 30, staffIds: new Set(["b1", "b2"]) },
    );

    expect(shares.map((s) => s.cents)).toEqual([7000, 2000, 1000]);
  });

  it("splits normally when nobody in the role worked", () => {
    const input = { totalCents: 10000, entries: [staff("s1", 6), staff("b1", 0)] };

    expect(splitWithSetAside(input, { percent: 10, staffIds: new Set(["b1"]) })).toEqual({
      shares: splitTipsDetailed(input),
      setAsideCents: 0,
    });
  });

  it("splits normally when only the role worked", () => {
    const input = { totalCents: 10000, entries: [staff("b1", 6), staff("b2", 4)] };

    expect(splitWithSetAside(input, BAR)).toEqual({
      shares: splitTipsDetailed(input),
      setAsideCents: 0,
    });
  });

  it("gives 0 to a zero-hour member of the role", () => {
    const { shares } = splitWithSetAside(
      { totalCents: 10000, entries: [staff("s1", 6), staff("b1", 6), staff("b2", 0)] },
      BAR,
    );

    expect(shares.map((s) => s.cents)).toEqual([9000, 1000, 0]);
  });

  it("splits a total of 0 into zeros", () => {
    const { shares } = splitWithSetAside({ ...SHIFT, totalCents: 0 }, BAR);

    expect(shares.map((s) => s.cents)).toEqual([0, 0, 0, 0]);
  });

  it.each([0, 51, 2.5, -1, Number.NaN])("rejects a set-aside percent of %s", (percent) => {
    expect(() => splitWithSetAside(SHIFT, { percent, staffIds: new Set(["b1"]) })).toThrow(
      /percent/i,
    );
  });

  it("still rejects a manager entry (federal tip-pool rule)", () => {
    expect(() =>
      splitWithSetAside(
        { totalCents: 100, entries: [staff("s1", 1), { ...staff("m1", 1), role: "MANAGER" }] },
        BAR,
      ),
    ).toThrow(/MANAGER/);
  });
});

describe("setAsideApplies (#32 security review Low 2)", () => {
  it.each([
    ["both sides worked", [staff("s1", 6), staff("b1", 4)], true],
    ["nobody in the role worked", [staff("s1", 6), staff("b1", 0)], false],
    ["only the role worked", [staff("b1", 6), staff("b2", 4)], false],
  ])("%s", (_name, entries, expected) => {
    expect(setAsideApplies(entries, new Set(["b1", "b2"]))).toBe(expected);
  });
});
