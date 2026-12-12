import { describe, expect, it } from "vitest";
import { HISTORY_PERIODS, periodStart, periodTotals } from "./tip-history";

// Sat Dec 12, 2026: its week starts Mon Dec 7.
const TODAY = "2026-12-12";

describe("periodStart (#30 AC2)", () => {
  it.each([
    ["2026-12-07", "2026-12-07"], // Monday starts its own week
    ["2026-12-13", "2026-12-07"], // Sunday ends the week that started Monday
    ["2026-12-14", "2026-12-14"], // next Monday starts a new week
    ["2026-12-31", "2026-12-28"], // across the year boundary...
    ["2027-01-01", "2026-12-28"], // ...Dec 31 and Jan 1 share a week
  ])("week of %s starts %s (Monday)", (date, start) => {
    expect(periodStart("week", date)).toBe(start);
  });

  it.each([
    ["2026-11-30", "2026-11-01"],
    ["2026-12-01", "2026-12-01"],
    ["2026-12-31", "2026-12-01"],
    ["2027-01-01", "2027-01-01"],
  ])("month of %s starts %s", (date, start) => {
    expect(periodStart("month", date)).toBe(start);
  });
});

describe("periodTotals by week (#30 AC2, AC3)", () => {
  it("totals each Monday-to-Sunday week in integer cents, newest first", () => {
    const totals = periodTotals(
      [
        { date: "2026-12-07", amountCents: 1000 }, // Mon: this week
        { date: "2026-12-12", amountCents: 2501 }, // Sat: this week
        { date: "2026-12-06", amountCents: 333 }, // Sun: last week
      ],
      "week",
      TODAY,
    );

    expect(totals[0]).toEqual({
      start: "2026-12-07",
      label: "Week of Dec 7, 2026",
      totalCents: 3501,
    });
    expect(totals[1]).toEqual({
      start: "2026-11-30",
      label: "Week of Nov 30, 2026",
      totalCents: 333,
    });
  });

  it("always lists 12 weeks; empty weeks total 0", () => {
    const totals = periodTotals([], "week", TODAY);

    expect(totals).toHaveLength(HISTORY_PERIODS);
    expect(totals.map((t) => t.totalCents)).toEqual(Array(12).fill(0));
    expect(totals[11].start).toBe("2026-09-21");
  });

  it("leaves out shares before the 12th week and after the current week", () => {
    const totals = periodTotals(
      [
        { date: "2026-09-20", amountCents: 500 }, // Sun before the oldest week (Sep 21)
        { date: "2026-09-21", amountCents: 700 }, // first day of the oldest week
        { date: "2026-12-13", amountCents: 900 }, // tomorrow, still this week
        { date: "2026-12-14", amountCents: 1100 }, // next week
      ],
      "week",
      TODAY,
    );

    expect(totals[0].totalCents).toBe(900);
    expect(totals[11].totalCents).toBe(700);
    expect(totals.reduce((acc, t) => acc + t.totalCents, 0)).toBe(1600);
  });
});

describe("periodTotals by month (#30 AC2, AC3)", () => {
  it("splits at month boundaries, newest first", () => {
    const totals = periodTotals(
      [
        { date: "2026-11-30", amountCents: 1200 },
        { date: "2026-12-01", amountCents: 3400 },
        { date: "2026-12-12", amountCents: 1 },
      ],
      "month",
      TODAY,
    );

    expect(totals[0]).toEqual({ start: "2026-12-01", label: "December 2026", totalCents: 3401 });
    expect(totals[1]).toEqual({ start: "2026-11-01", label: "November 2026", totalCents: 1200 });
  });

  it("lists 12 months back across the year boundary; empty months total 0", () => {
    const totals = periodTotals([], "month", "2027-01-15");

    expect(totals).toHaveLength(12);
    expect(totals.map((t) => t.start).slice(0, 3)).toEqual([
      "2027-01-01",
      "2026-12-01",
      "2026-11-01",
    ]);
    expect(totals[11]).toEqual({ start: "2026-02-01", label: "February 2026", totalCents: 0 });
  });
});
