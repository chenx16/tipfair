import { describe, expect, it } from "vitest";
import { splitTips, type SplitInput } from "./split-tips";
import { totalsByRole } from "./totals-by-role";

describe("totalsByRole", () => {
  describe("AC1: groups split results by role", () => {
    it("sums cents for rows that share a role", () => {
      const totals = totalsByRole([
        { role: "STAFF", cents: 6000 },
        { role: "STAFF", cents: 4000 },
      ]);

      expect(totals).toEqual([{ role: "STAFF", cents: 10000 }]);
    });

    it("returns one total per distinct role, in first-seen order", () => {
      const totals = totalsByRole([
        { role: "Server", cents: 500 },
        { role: "Busser", cents: 200 },
        { role: "Server", cents: 300 },
        { role: "Host", cents: 100 },
      ]);

      expect(totals).toEqual([
        { role: "Server", cents: 800 },
        { role: "Busser", cents: 200 },
        { role: "Host", cents: 100 },
      ]);
    });

    it("returns an empty list for no rows", () => {
      expect(totalsByRole([])).toEqual([]);
    });

    it("rejects non-integer or negative cents", () => {
      expect(() => totalsByRole([{ role: "STAFF", cents: 1.5 }])).toThrow(/integer/);
      expect(() => totalsByRole([{ role: "STAFF", cents: -1 }])).toThrow(/negative/);
    });
  });

  describe("AC2: role totals add up exactly to the shift total", () => {
    function roleTotalsSum(input: SplitInput): number {
      const shares = splitTips(input);
      const rows = input.entries.map((entry, i) => ({ role: entry.role, cents: shares[i].cents }));
      return totalsByRole(rows).reduce((acc, total) => acc + total.cents, 0);
    }

    it.each([
      { label: "$100.00 across 3 equal entries", totalCents: 10000, hours: [5, 5, 5] },
      { label: "$0.01 across 2 entries", totalCents: 1, hours: [4, 4] },
      { label: "$0.99 across 7 uneven entries", totalCents: 99, hours: [1, 2, 3, 4, 5, 6, 7] },
      { label: "$1,234.57 with fractional hours", totalCents: 123457, hours: [6.5, 3.25, 0.75] },
      { label: "$0.00 total", totalCents: 0, hours: [3, 0] },
    ])("role totals sum to the split total: $label", ({ totalCents, hours }) => {
      const input: SplitInput = {
        totalCents,
        entries: hours.map((h, i) => ({ staffId: `s${i}`, role: "STAFF", hours: h, points: 1 })),
      };

      expect(roleTotalsSum(input)).toBe(totalCents);
    });
  });

  describe("AC4: roles with no staff in the shift are not shown", () => {
    it("omits roles that have no rows", () => {
      const totals = totalsByRole([
        { role: "STAFF", cents: 700 },
        { role: "STAFF", cents: 300 },
      ]);

      expect(totals.map((total) => total.role)).toEqual(["STAFF"]);
    });
  });
});
