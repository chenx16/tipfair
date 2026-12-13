import { describe, expect, it } from "vitest";
import { parseShareFilter, parseSharePage } from "./share-filter-schema";

const NO_VALUES = { from: "", to: "", venue: "", min: "", max: "" };

describe("parseShareFilter (#72 AC1)", () => {
  it("returns no filter and no errors when no params are set", () => {
    expect(parseShareFilter({})).toEqual({ filter: {}, errors: {}, values: NO_VALUES });
  });

  it("treats blank params as not set", () => {
    expect(parseShareFilter({ from: "", to: "  ", venue: "", min: "", max: "" })).toEqual({
      filter: {},
      errors: {},
      values: NO_VALUES,
    });
  });

  it("parses every filter, with amounts in integer cents", () => {
    const result = parseShareFilter({
      from: "2026-12-01",
      to: "2026-12-13",
      venue: "v-cafe",
      min: "100",
      max: " 300.5 ",
    });

    expect(result.errors).toEqual({});
    expect(result.filter).toEqual({
      from: "2026-12-01",
      to: "2026-12-13",
      venueId: "v-cafe",
      minCents: 10000,
      maxCents: 30050,
    });
    expect(result.values).toEqual({
      from: "2026-12-01",
      to: "2026-12-13",
      venue: "v-cafe",
      min: "100",
      max: "300.5",
    });
  });

  it("accepts from equal to to, and min equal to max (inclusive ranges)", () => {
    const result = parseShareFilter({
      from: "2026-12-12",
      to: "2026-12-12",
      min: "5",
      max: "5.00",
    });

    expect(result.errors).toEqual({});
    expect(result.filter).toEqual({
      from: "2026-12-12",
      to: "2026-12-12",
      minCents: 500,
      maxCents: 500,
    });
  });

  it("accepts $0 and $1,000,000.00 as bounds", () => {
    expect(parseShareFilter({ min: "0", max: "1000000.00" }).filter).toEqual({
      minCents: 0,
      maxCents: 100_000_000,
    });
  });
});

describe("parseShareFilter rejects invalid values (#72 AC1)", () => {
  it.each([
    ["from", "12/01/2026", "Enter a date like 2026-12-01"],
    ["from", "2026-02-30", "Enter a date like 2026-12-01"],
    ["to", "yesterday", "Enter a date like 2026-12-01"],
    ["min", "-5", "Enter an amount like 12.50"],
    ["min", "1.234", "Enter an amount like 12.50"],
    ["max", "abc", "Enter an amount like 12.50"],
    ["max", "1000000.01", "Amount must be at most $1,000,000.00"],
    ["venue", "../other", "Pick a venue from the list"],
  ])("%s = %j → %s", (field, value, message) => {
    const result = parseShareFilter({ [field]: value });

    expect(result.errors).toEqual({ [field]: message });
    expect(result.filter).toEqual({});
  });

  it("rejects a from date after the to date", () => {
    const result = parseShareFilter({ from: "2026-12-13", to: "2026-12-01" });

    expect(result.errors).toEqual({ to: "To must be on or after From" });
    expect(result.filter).toEqual({});
  });

  it("rejects a minimum above the maximum", () => {
    const result = parseShareFilter({ min: "300", max: "100" });

    expect(result.errors).toEqual({ max: "Max must be at least Min" });
    expect(result.filter).toEqual({});
  });

  it("rejects a param given twice", () => {
    const result = parseShareFilter({ venue: ["v-a", "v-b"] });

    expect(result.errors).toEqual({ venue: "Pick a venue from the list" });
    expect(result.filter).toEqual({});
  });

  it("applies no filter when any one field is invalid, but keeps the values for the form", () => {
    const result = parseShareFilter({ from: "2026-12-01", min: "abc" });

    expect(result.filter).toEqual({});
    expect(result.values).toEqual({ ...NO_VALUES, from: "2026-12-01", min: "abc" });
  });

  it("ignores params it does not know", () => {
    expect(parseShareFilter({ page: "2", sort: "x" })).toEqual({
      filter: {},
      errors: {},
      values: NO_VALUES,
    });
  });
});

describe("parseSharePage (#74 AC1)", () => {
  it("is page 1 when no page is given, or it is blank", () => {
    expect(parseSharePage({})).toEqual({ page: 1 });
    expect(parseSharePage({ page: " " })).toEqual({ page: 1 });
  });

  it.each([
    ["1", 1],
    ["2", 2],
    [" 7 ", 7],
    ["10000", 10000],
  ])("reads page %j as %i", (value, page) => {
    expect(parseSharePage({ page: value })).toEqual({ page });
  });

  it.each(["0", "-1", "1.5", "abc", "10001", "1e3", "0x2"])(
    "rejects page %j: page 1 with a message",
    (value) => {
      expect(parseSharePage({ page: value })).toEqual({
        page: 1,
        error: "Pick a page from the list",
      });
    },
  );

  it("rejects a page given twice", () => {
    expect(parseSharePage({ page: ["2", "3"] })).toEqual({
      page: 1,
      error: "Pick a page from the list",
    });
  });
});
