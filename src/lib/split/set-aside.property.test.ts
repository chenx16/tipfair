import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { splitWithSetAside } from "./set-aside";
import type { SplitEntry } from "./split-tips";

const hundredths = (max: number) => fc.integer({ min: 0, max }).map((n) => n / 100);

/** Random valid entries with unique ids; `inGroup` decides set-aside membership. */
const entries = fc.uniqueArray(
  fc.record({
    staffId: fc.stringMatching(/^[a-z0-9]{1,8}$/),
    role: fc.constant("STAFF" as const),
    hours: hundredths(2400),
    points: hundredths(9999),
    inGroup: fc.boolean(),
  }),
  { minLength: 1, maxLength: 20, selector: (e) => e.staffId },
);

const caseArb = fc
  .record({
    totalCents: fc.integer({ min: 0, max: 100_000_000 }),
    entries,
    percent: fc.integer({ min: 1, max: 50 }),
  })
  .filter(({ totalCents, entries: list }) => totalCents === 0 || list.some(hasWeight));

function hasWeight({ hours, points }: { hours: number; points: number }): boolean {
  return hours > 0 && points > 0;
}

function toInput(c: CaseValue) {
  const list: SplitEntry[] = c.entries.map(({ staffId, role, hours, points }) => ({
    staffId,
    role,
    hours,
    points,
  }));
  const staffIds = new Set(c.entries.filter((e) => e.inGroup).map((e) => e.staffId));
  return {
    input: { totalCents: c.totalCents, entries: list },
    setAside: { percent: c.percent, staffIds },
  };
}

type CaseValue = {
  totalCents: number;
  entries: (SplitEntry & { inGroup: boolean })[];
  percent: number;
};

describe("splitWithSetAside properties (fast-check, #32)", () => {
  it("shares always sum to the total, to the cent", () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        const { input, setAside } = toInput(c);
        const { shares } = splitWithSetAside(input, setAside);
        expect(shares.reduce((acc, s) => acc + s.cents, 0)).toBe(input.totalCents);
      }),
    );
  });

  it("when both sides have weight, the group gets exactly floor(total × percent / 100)", () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        const { input, setAside } = toInput(c);
        const groupHasWeight = c.entries.some((e) => e.inGroup && hasWeight(e));
        const restHasWeight = c.entries.some((e) => !e.inGroup && hasWeight(e));
        const { shares, setAsideCents } = splitWithSetAside(input, setAside);
        const groupSum = shares
          .filter((s) => setAside.staffIds.has(s.staffId))
          .reduce((acc, s) => acc + s.cents, 0);

        if (groupHasWeight && restHasWeight) {
          const expected = Math.floor((input.totalCents * c.percent) / 100);
          expect(setAsideCents).toBe(expected);
          expect(groupSum).toBe(expected);
        } else {
          expect(setAsideCents).toBe(0);
        }
      }),
    );
  });

  it("same input → same split (determinism)", () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        const first = toInput(c);
        const second = toInput(c);
        expect(splitWithSetAside(first.input, first.setAside)).toEqual(
          splitWithSetAside(second.input, second.setAside),
        );
      }),
    );
  });
});
