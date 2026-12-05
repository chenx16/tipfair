import { describe, expect, it } from "vitest";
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
});
