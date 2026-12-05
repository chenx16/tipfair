import { describe, expect, it } from "vitest";
import type { PreviewRow } from "@/server/shift-preview-state";
import { toSplitCsv } from "./split-csv";

function row(values: Partial<PreviewRow> = {}): PreviewRow {
  return { name: "Ana", role: "STAFF", hours: 6, points: 1, cents: 6000, ...values };
}

const HEADER = "name,role,hours,tips\r\n";

describe("toSplitCsv", () => {
  describe("AC1: converts split results to CSV with columns name, role, hours, tips", () => {
    it("writes a header and one line per row", () => {
      const csv = toSplitCsv([
        row({ name: "Ana", hours: 6, cents: 6000 }),
        row({ name: "Ben", hours: 4.5, cents: 4000 }),
      ]);

      expect(csv).toBe(`${HEADER}Ana,STAFF,6,60.00\r\nBen,STAFF,4.5,40.00\r\n`);
    });

    it("returns only the header for no rows", () => {
      expect(toSplitCsv([])).toBe(HEADER);
    });
  });
});
