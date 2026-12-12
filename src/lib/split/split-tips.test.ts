import { describe, expect, it } from "vitest";
import { splitTips, splitTipsDetailed, type SplitEntry } from "./split-tips";

function staff(staffId: string, hours: number, points = 1): SplitEntry {
  return { staffId, role: "STAFF", hours, points };
}

describe("splitTips", () => {
  describe("AC1: splits by hours", () => {
    it("splits $100.00 across 6h and 4h into 6000 and 4000 cents", () => {
      const shares = splitTips({
        totalCents: 10000,
        entries: [staff("a", 6), staff("b", 4)],
      });

      expect(shares).toEqual([
        { staffId: "a", cents: 6000 },
        { staffId: "b", cents: 4000 },
      ]);
    });

    it("gives equal shares for equal hours", () => {
      const shares = splitTips({
        totalCents: 5000,
        entries: [staff("a", 5), staff("b", 5)],
      });

      expect(shares).toEqual([
        { staffId: "a", cents: 2500 },
        { staffId: "b", cents: 2500 },
      ]);
    });

    it("handles fractional hours", () => {
      const shares = splitTips({
        totalCents: 10000,
        entries: [staff("a", 7.5), staff("b", 2.5)],
      });

      expect(shares).toEqual([
        { staffId: "a", cents: 7500 },
        { staffId: "b", cents: 2500 },
      ]);
    });
  });

  describe("AC2: splits by role points", () => {
    it("gives a server (1.0) twice a busser (0.5) for equal hours", () => {
      const shares = splitTips({
        totalCents: 9000,
        entries: [staff("server", 5, 1.0), staff("busser", 5, 0.5)],
      });

      expect(shares).toEqual([
        { staffId: "server", cents: 6000 },
        { staffId: "busser", cents: 3000 },
      ]);
    });

    it("weights by hours × points when both differ", () => {
      // weights: 4 × 1.0 = 4, 8 × 0.5 = 4 → equal shares
      const shares = splitTips({
        totalCents: 8000,
        entries: [staff("server", 4, 1.0), staff("busser", 8, 0.5)],
      });

      expect(shares).toEqual([
        { staffId: "server", cents: 4000 },
        { staffId: "busser", cents: 4000 },
      ]);
    });
  });

  describe("AC3: shares always sum exactly to the total", () => {
    it.each([
      {
        name: "$100.00 across 3 equal entries",
        totalCents: 10000,
        entries: [staff("a", 1), staff("b", 1), staff("c", 1)],
      },
      {
        name: "1 cent across 3 entries",
        totalCents: 1,
        entries: [staff("a", 2), staff("b", 3), staff("c", 4)],
      },
      {
        name: "mixed hours and points",
        totalCents: 10001,
        entries: [staff("a", 7, 1), staff("b", 5, 0.5), staff("c", 3, 0.75)],
      },
      {
        name: "fractional hours",
        totalCents: 10000,
        entries: [staff("a", 1.5), staff("b", 2.25), staff("c", 3)],
      },
      {
        name: "seven entries",
        totalCents: 12345,
        entries: ["a", "b", "c", "d", "e", "f", "g"].map((id) => staff(id, 1)),
      },
    ])("$name", ({ totalCents, entries }) => {
      const shares = splitTips({ totalCents, entries });

      const sumOfShares = shares.reduce((acc, share) => acc + share.cents, 0);
      expect(sumOfShares).toBe(totalCents);
    });
  });

  describe("AC4: leftover cents go to the largest fractional remainder", () => {
    it("splits $100.00 across 3 equal entries into 3334, 3333, 3333", () => {
      const shares = splitTips({
        totalCents: 10000,
        entries: [staff("a", 1), staff("b", 1), staff("c", 1)],
      });

      expect(shares).toEqual([
        { staffId: "a", cents: 3334 },
        { staffId: "b", cents: 3333 },
        { staffId: "c", cents: 3333 },
      ]);
    });

    it("breaks ties by staffId ascending, regardless of input order", () => {
      const shares = splitTips({
        totalCents: 10000,
        entries: [staff("c", 1), staff("a", 1), staff("b", 1)],
      });

      expect(shares).toEqual([
        { staffId: "c", cents: 3333 },
        { staffId: "a", cents: 3334 },
        { staffId: "b", cents: 3333 },
      ]);
    });

    it("gives the leftover cent to the largest remainder before staffId", () => {
      // exact shares: a = 33.33…, b = 66.66… → b has the larger remainder
      const shares = splitTips({
        totalCents: 100,
        entries: [staff("a", 1), staff("b", 2)],
      });

      expect(shares).toEqual([
        { staffId: "a", cents: 33 },
        { staffId: "b", cents: 67 },
      ]);
    });

    it("hands out multiple leftover cents one at a time", () => {
      // exact shares: 3.66… each → base 3 each, 2 leftover cents → a, b
      const shares = splitTips({
        totalCents: 11,
        entries: [staff("a", 1), staff("b", 1), staff("c", 1)],
      });

      expect(shares).toEqual([
        { staffId: "a", cents: 4 },
        { staffId: "b", cents: 4 },
        { staffId: "c", cents: 3 },
      ]);
    });

    it("gives a single cent to the lowest staffId when it can't be split", () => {
      const shares = splitTips({
        totalCents: 1,
        entries: [staff("b", 1), staff("a", 1)],
      });

      expect(shares).toEqual([
        { staffId: "b", cents: 0 },
        { staffId: "a", cents: 1 },
      ]);
    });
  });

  describe("AC5: a total of 0 gives every share 0", () => {
    it("gives 0 to every entry with hours", () => {
      const shares = splitTips({
        totalCents: 0,
        entries: [staff("a", 6), staff("b", 4, 0.5)],
      });

      expect(shares).toEqual([
        { staffId: "a", cents: 0 },
        { staffId: "b", cents: 0 },
      ]);
    });

    it("gives 0 to every entry when everyone also has 0 hours", () => {
      const shares = splitTips({
        totalCents: 0,
        entries: [staff("a", 0), staff("b", 0)],
      });

      expect(shares).toEqual([
        { staffId: "a", cents: 0 },
        { staffId: "b", cents: 0 },
      ]);
    });

    it("returns no shares for no entries", () => {
      expect(splitTips({ totalCents: 0, entries: [] })).toEqual([]);
    });
  });

  describe("AC6: zero-hour entries get 0", () => {
    it("gives 0 to a zero-hour entry and splits the total among the rest", () => {
      const shares = splitTips({
        totalCents: 10000,
        entries: [staff("a", 6), staff("b", 0), staff("c", 4)],
      });

      expect(shares).toEqual([
        { staffId: "a", cents: 6000 },
        { staffId: "b", cents: 0 },
        { staffId: "c", cents: 4000 },
      ]);
    });

    it("never gives a leftover cent to a zero-hour entry, even with the lowest staffId", () => {
      const shares = splitTips({
        totalCents: 100,
        entries: [staff("a", 0), staff("b", 1), staff("c", 1), staff("d", 1)],
      });

      expect(shares).toEqual([
        { staffId: "a", cents: 0 },
        { staffId: "b", cents: 34 },
        { staffId: "c", cents: 33 },
        { staffId: "d", cents: 33 },
      ]);
    });
  });

  describe("AC7: throws for invalid input", () => {
    it("throws for a negative total", () => {
      expect(() => splitTips({ totalCents: -100, entries: [staff("a", 1)] })).toThrow(/total/i);
    });

    it("throws for negative hours", () => {
      expect(() =>
        splitTips({ totalCents: 10000, entries: [staff("a", 4), staff("b", -1)] }),
      ).toThrow(/hours/i);
    });

    it("throws for negative points", () => {
      expect(() =>
        splitTips({ totalCents: 10000, entries: [staff("a", 4), staff("b", 4, -0.5)] }),
      ).toThrow(/points/i);
    });

    it("throws when all weights are zero and the total is positive", () => {
      expect(() =>
        splitTips({ totalCents: 10000, entries: [staff("a", 0), staff("b", 0)] }),
      ).toThrow(/weight/i);
    });

    it("throws when there are no entries and the total is positive", () => {
      expect(() => splitTips({ totalCents: 10000, entries: [] })).toThrow(/weight/i);
    });

    it("still validates entries when the total is 0", () => {
      expect(() => splitTips({ totalCents: 0, entries: [staff("a", -1)] })).toThrow(/hours/i);
    });
  });

  describe("AC7: managers and owners never receive a share", () => {
    it.each(["MANAGER", "OWNER"] as const)("throws for an entry with role %s", (role) => {
      expect(() =>
        splitTips({
          totalCents: 10000,
          entries: [staff("a", 4), { staffId: "boss", role, hours: 4, points: 1 }],
        }),
      ).toThrow(new RegExp(`${role}.*boss|boss.*${role}`));
    });

    it("throws for a MANAGER entry even with 0 hours and a 0 total", () => {
      expect(() =>
        splitTips({
          totalCents: 0,
          entries: [{ staffId: "boss", role: "MANAGER", hours: 0, points: 1 }],
        }),
      ).toThrow(/MANAGER/);
    });
  });

  describe("integer weights (#61 AC3)", () => {
    it("gives the only leftover cent across 1h × 0.3 and 3h × 0.1 (equal weights) to the lower staffId", () => {
      expect(
        splitTips({ totalCents: 1, entries: [staff("b", 3, 0.1), staff("a", 1, 0.3)] }),
      ).toEqual([
        { staffId: "b", cents: 0 },
        { staffId: "a", cents: 1 },
      ]);
    });

    it.each([
      { name: "hours with 3 decimals", entry: staff("a", 1.234), message: /hours/i },
      { name: "points with 3 decimals", entry: staff("a", 1, 0.125), message: /points/i },
      { name: "hours that are not a number", entry: staff("a", Number.NaN), message: /hours/i },
    ])("throws for $name", ({ entry, message }) => {
      expect(() => splitTips({ totalCents: 100, entries: [entry] })).toThrow(message);
    });

    it("splits $999,999.99 across 100 fine-grained weights to the cent", () => {
      const entries = Array.from({ length: 100 }, (_, i) =>
        staff(`s${String(i).padStart(3, "0")}`, 23.99 - i * 0.07, 99.99 - i * 0.31),
      ).map((entry) => ({
        ...entry,
        hours: Math.round(entry.hours * 100) / 100,
        points: Math.round(entry.points * 100) / 100,
      }));

      const shares = splitTips({ totalCents: 99_999_999, entries });

      expect(shares.reduce((acc, share) => acc + share.cents, 0)).toBe(99_999_999);
      expect(shares.every((share) => Number.isInteger(share.cents) && share.cents >= 0)).toBe(true);
    });
  });
});

describe("splitTipsDetailed reports leftover cents (#28 AC1)", () => {
  it("marks the entry that got the leftover cent ($100.00 across 3 equal entries)", () => {
    expect(
      splitTipsDetailed({
        totalCents: 10000,
        entries: [staff("b", 1), staff("a", 1), staff("c", 1)],
      }),
    ).toEqual([
      { staffId: "b", cents: 3333, leftoverCents: 0 },
      { staffId: "a", cents: 3334, leftoverCents: 1 },
      { staffId: "c", cents: 3333, leftoverCents: 0 },
    ]);
  });

  it("marks each of several leftover cents by largest remainder", () => {
    // 5 cents over 3 equal entries: base 1 each, 2 left over, to a and b (ties by staffId).
    expect(
      splitTipsDetailed({ totalCents: 5, entries: [staff("c", 1), staff("b", 1), staff("a", 1)] }),
    ).toEqual([
      { staffId: "c", cents: 1, leftoverCents: 0 },
      { staffId: "b", cents: 2, leftoverCents: 1 },
      { staffId: "a", cents: 2, leftoverCents: 1 },
    ]);
  });

  it("marks no leftover when the split is exact or the total is 0", () => {
    const exact = splitTipsDetailed({ totalCents: 10000, entries: [staff("a", 6), staff("b", 4)] });
    const zero = splitTipsDetailed({ totalCents: 0, entries: [staff("a", 6)] });

    expect(exact.map((s) => s.leftoverCents)).toEqual([0, 0]);
    expect(zero).toEqual([{ staffId: "a", cents: 0, leftoverCents: 0 }]);
  });

  it("gives the same cents as splitTips", () => {
    const input = { totalCents: 10001, entries: [staff("a", 3, 0.3), staff("b", 7, 0.7)] };

    expect(splitTipsDetailed(input).map(({ staffId, cents }) => ({ staffId, cents }))).toEqual(
      splitTips(input),
    );
  });
});
