import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { splitTips, splitTipsDetailed, type SplitInput } from "./split-tips";

/** A value with at most 2 decimals, built from whole hundredths so it is always valid input. */
const hundredths = (max: number) => fc.integer({ min: 0, max }).map((n) => n / 100);

const entry = fc.record({
  staffId: fc.stringMatching(/^[a-z0-9]{1,8}$/),
  role: fc.constant("STAFF" as const),
  hours: hundredths(2400), // 0–24 hours
  points: hundredths(9999), // 0–99.99 points
});

/** Random valid inputs: unique staff ids, and some weight whenever there are tips to split. */
const splitInput: fc.Arbitrary<SplitInput> = fc
  .record({
    totalCents: fc.integer({ min: 0, max: 100_000_000 }), // up to $1,000,000.00
    entries: fc.uniqueArray(entry, { minLength: 1, maxLength: 30, selector: (e) => e.staffId }),
  })
  .filter(({ totalCents, entries }) => totalCents === 0 || entries.some(hasWeight));

function hasWeight({ hours, points }: { hours: number; points: number }): boolean {
  return hours > 0 && points > 0;
}

/** The exact share rounded down, from whole hundredths (independent of the engine's code path). */
function flooredShare(input: SplitInput, index: number): bigint {
  const weight = (e: { hours: number; points: number }): bigint =>
    BigInt(Math.round(e.hours * 100)) * BigInt(Math.round(e.points * 100));
  const totalWeight = input.entries.reduce((acc, e) => acc + weight(e), BigInt(0));
  if (totalWeight === BigInt(0)) return BigInt(0);
  return (BigInt(input.totalCents) * weight(input.entries[index])) / totalWeight;
}

describe("split engine properties (fast-check, #28 AC2)", () => {
  it("shares always sum to the total, to the cent", () => {
    fc.assert(
      fc.property(splitInput, (input) => {
        const sum = splitTips(input).reduce((acc, share) => acc + share.cents, 0);
        expect(sum).toBe(input.totalCents);
      }),
    );
  });

  it("each share is the exact share rounded down, plus its leftover cent (0 or 1)", () => {
    fc.assert(
      fc.property(splitInput, (input) => {
        splitTipsDetailed(input).forEach((share, i) => {
          expect([0, 1]).toContain(share.leftoverCents);
          expect(BigInt(share.cents - share.leftoverCents)).toBe(flooredShare(input, i));
        });
      }),
    );
  });

  it("hands out fewer leftover cents than there are entries", () => {
    fc.assert(
      fc.property(splitInput, (input) => {
        const leftovers = splitTipsDetailed(input).reduce((acc, s) => acc + s.leftoverCents, 0);
        expect(leftovers).toBeLessThan(input.entries.length);
      }),
    );
  });

  it("does not depend on the order the entries are listed in", () => {
    fc.assert(
      fc.property(splitInput, (input) => {
        const byStaff = (shares: ReturnType<typeof splitTipsDetailed>) =>
          Object.fromEntries(shares.map((s) => [s.staffId, s]));
        const reversed = { ...input, entries: [...input.entries].reverse() };

        expect(byStaff(splitTipsDetailed(reversed))).toEqual(byStaff(splitTipsDetailed(input)));
      }),
    );
  });
});

describe("split engine determinism (#28 AC3)", () => {
  it("the same input always gives the same split (random inputs)", () => {
    fc.assert(
      fc.property(splitInput, (input) => {
        expect(splitTipsDetailed(input)).toEqual(splitTipsDetailed(structuredClone(input)));
      }),
    );
  });

  it("a tie case gives the same split 100 times in a row", () => {
    const input: SplitInput = {
      totalCents: 10000,
      entries: ["c", "a", "b"].map((staffId) => ({ staffId, role: "STAFF", hours: 1, points: 1 })),
    };
    const first = splitTipsDetailed(input);

    for (let run = 0; run < 100; run++) {
      expect(splitTipsDetailed(input)).toEqual(first);
    }
    expect(first.find((s) => s.leftoverCents === 1)?.staffId).toBe("a");
  });
});
