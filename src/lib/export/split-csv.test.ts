import { describe, expect, it } from "vitest";
import type { PreviewRow } from "@/server/shift-preview-state";
import { toSplitCsv } from "./split-csv";

function row(values: Partial<PreviewRow> = {}): PreviewRow {
  return {
    membershipId: "m-ana",
    name: "Ana",
    role: "STAFF",
    hours: 6,
    points: 1,
    cents: 6000,
    leftoverCents: 0,
    ...values,
  };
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

  describe("AC2: tips as dollars with 2 decimals; names escaped", () => {
    it.each([
      { cents: 0, tips: "0.00" },
      { cents: 5, tips: "0.05" },
      { cents: 50, tips: "0.50" },
      { cents: 1234567, tips: "12345.67" },
    ])("formats $cents cents as $tips", ({ cents, tips }) => {
      expect(toSplitCsv([row({ cents })])).toBe(`${HEADER}Ana,STAFF,6,${tips}\r\n`);
    });

    it.each([-1, 1.5, Number.NaN])("throws for non-integer or negative cents %s", (cents) => {
      expect(() => toSplitCsv([row({ cents })])).toThrow(/cents/i);
    });

    it.each([
      { name: "Lee, Jr.", field: '"Lee, Jr."' },
      { name: 'Ana "AJ"', field: '"Ana ""AJ"""' },
      { name: "Ana\nB", field: '"Ana\nB"' },
    ])("quotes names containing commas, quotes or newlines: $name", ({ name, field }) => {
      expect(toSplitCsv([row({ name })])).toBe(`${HEADER}${field},STAFF,6,60.00\r\n`);
    });

    it.each([
      { name: "=SUM(A1)", field: "'=SUM(A1)" },
      { name: "+1", field: "'+1" },
      { name: "-Ana", field: "'-Ana" },
      { name: "@Ana", field: "'@Ana" },
      { name: "=A1,B1", field: `"'=A1,B1"` },
    ])("prefixes names that start with = + - @ with a quote: $name", ({ name, field }) => {
      expect(toSplitCsv([row({ name })])).toBe(`${HEADER}${field},STAFF,6,60.00\r\n`);
    });

    // Names now come from staff members' own profiles (#24), so guard every formula start.
    it.each([
      { name: "\t=1+1", field: "'\t=1+1" },
      { name: "\r=1+1", field: `"'\r=1+1"` },
      {
        name: '=HYPERLINK("http://x.test","pay")',
        field: `"'=HYPERLINK(""http://x.test"",""pay"")"`,
      },
    ])(
      "neutralises names starting with tab or CR, and roster-style formulas: $name",
      ({ name, field }) => {
        expect(toSplitCsv([row({ name })])).toBe(`${HEADER}${field},STAFF,6,60.00\r\n`);
      },
    );
  });
});
