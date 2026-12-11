import { describe, expect, it } from "vitest";
import { formDataToShiftInput, shiftPreviewSchema, toFieldErrors } from "./shift-preview-schema";

function row(membershipId: string, hours: string) {
  return { membershipId, hours };
}

function form(total: string, entries: ReturnType<typeof row>[], date = "2026-12-11") {
  return { venueId: "demo-venue", date, total, entries };
}

function errorsFor(input: unknown): Record<string, string> {
  const result = shiftPreviewSchema.safeParse(input);
  if (result.success) throw new Error("expected validation to fail");
  return toFieldErrors(result.error);
}

describe("shiftPreviewSchema (#24 AC1, AC2)", () => {
  describe("valid input", () => {
    it("parses the total into cents and hours into numbers, keyed by membership", () => {
      const result = shiftPreviewSchema.parse(
        form("100.00", [row("m-sam", "6"), row("m-ben", "4")]),
      );

      expect(result).toEqual({
        venueId: "demo-venue",
        date: "2026-12-11",
        totalCents: 10000,
        entries: [
          { membershipId: "m-sam", hours: 6 },
          { membershipId: "m-ben", hours: 4 },
        ],
      });
    });

    it("trims whitespace around the total and hours", () => {
      const result = shiftPreviewSchema.parse(form("  12.50 ", [row("m-sam", " 6.5 ")]));

      expect(result.totalCents).toBe(1250);
      expect(result.entries[0]).toEqual({ membershipId: "m-sam", hours: 6.5 });
    });

    it("accepts a zero total and zero hours", () => {
      const result = shiftPreviewSchema.parse(form("0", [row("m-sam", "0")]));

      expect(result.totalCents).toBe(0);
      expect(result.entries[0].hours).toBe(0);
    });

    it("does not read names, roles or points from the client", () => {
      const result = shiftPreviewSchema.parse(
        form("10", [{ ...row("m-sam", "4"), name: "Boss", role: "MANAGER", points: "9" } as never]),
      );

      expect(result.entries[0]).toEqual({ membershipId: "m-sam", hours: 4 });
    });
  });

  describe("invalid input", () => {
    it.each(["", "abc", "-5", "1.234", "$5", "1,000"])("rejects total %j", (total) => {
      expect(errorsFor(form(total, [row("m-sam", "6")]))).toHaveProperty("total");
    });

    it("rejects a total over $1,000,000", () => {
      expect(errorsFor(form("1000000.01", [row("m-sam", "6")]))).toHaveProperty("total");
    });

    it.each(["", "2026-13-01", "2026-02-30", "11/12/2026", "1999-12-31", "2101-01-01"])(
      "rejects date %j",
      (date) => {
        expect(errorsFor(form("10", [row("m-sam", "6")], date))).toEqual({
          date: "Enter the shift date",
        });
      },
    );

    it("requires at least one staff member", () => {
      expect(errorsFor(form("10", []))).toEqual({ entries: "Add at least one staff member" });
    });

    it.each(["", "m sam", "x".repeat(65)])("requires a staff member to be chosen (%j)", (id) => {
      expect(errorsFor(form("10", [row(id, "6")]))).toEqual({
        "entries.0.membershipId": "Choose a staff member",
      });
    });

    it.each(["", "  ", "abc", "-1", "25"])("rejects hours %j", (hours) => {
      expect(errorsFor(form("10", [row("m-sam", "6"), row("m-ben", hours)]))).toHaveProperty(
        "entries.1.hours",
      );
    });

    it("accepts up to 100 staff rows and rejects more (security-reviewer Low #3)", () => {
      const rows = (n: number) => Array.from({ length: n }, (_, i) => row(`m-${i}`, "1"));

      expect(shiftPreviewSchema.safeParse(form("10", rows(100))).success).toBe(true);
      expect(errorsFor(form("10", rows(101)))).toEqual({
        entries: "A shift can have at most 100 staff members",
      });
    });

    it("rejects hours with more than 2 decimals (stored as Decimal(5,2)) (#24 AC3)", () => {
      expect(errorsFor(form("10", [row("m-sam", "1.234")]))).toEqual({
        "entries.0.hours": "Hours can have at most 2 decimals",
      });
    });

    it("rejects the same staff member twice on the later row", () => {
      const errors = errorsFor(
        form("10", [row("m-sam", "6"), row("m-ben", "4"), row("m-sam", "2")]),
      );

      expect(errors).toEqual({
        "entries.2.membershipId": "Each staff member can appear only once",
      });
    });

    it("reports errors for several fields at once", () => {
      const errors = errorsFor(form("x", [row("", "-1")]));

      expect(Object.keys(errors).sort()).toEqual([
        "entries.0.hours",
        "entries.0.membershipId",
        "total",
      ]);
    });
  });
});

describe("toFieldErrors", () => {
  it("keeps the first message per dotted path", () => {
    const result = shiftPreviewSchema.safeParse(form("", [row("m-sam", "")]));
    if (result.success) throw new Error("expected validation to fail");

    const errors = toFieldErrors(result.error);

    expect(typeof errors.total).toBe("string");
    expect(typeof errors["entries.0.hours"]).toBe("string");
  });
});

describe("formDataToShiftInput", () => {
  it("rebuilds the venue, date, total and entries.N fields, ordered by N", () => {
    const formData = new FormData();
    formData.set("venueId", "demo-venue");
    formData.set("date", "2026-12-11");
    formData.set("total", "100.00");
    formData.set("entries.1.membershipId", "m-ben");
    formData.set("entries.1.hours", "4");
    formData.set("entries.0.membershipId", "m-sam");
    formData.set("entries.0.hours", "6");

    expect(formDataToShiftInput(formData)).toEqual(
      form("100.00", [row("m-sam", "6"), row("m-ben", "4")]),
    );
  });

  it("compacts gaps left by removed rows", () => {
    const formData = new FormData();
    formData.set("total", "5");
    formData.set("entries.3.membershipId", "m-cy");
    formData.set("entries.3.hours", "1");

    expect(formDataToShiftInput(formData)).toEqual({
      venueId: "",
      date: "",
      total: "5",
      entries: [row("m-cy", "1")],
    });
  });

  it("returns empty strings when fields are missing", () => {
    expect(formDataToShiftInput(new FormData())).toEqual({
      venueId: "",
      date: "",
      total: "",
      entries: [],
    });
  });
});
