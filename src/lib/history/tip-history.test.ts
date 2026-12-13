import { describe, expect, it } from "vitest";
import { HISTORY_PERIODS, periodStart, periodTotals, type DatedShare } from "./tip-history";

// Sat Dec 12, 2026: its week starts Mon Dec 7.
const TODAY = "2026-12-12";

const CAFE = { venueId: "v-cafe", venueName: "Demo Café" };
const BAR = { venueId: "v-bar", venueName: "Corner Bar" };

function cafe(date: string, amountCents: number): DatedShare {
  return { date, amountCents, ...CAFE };
}

function bar(date: string, amountCents: number): DatedShare {
  return { date, amountCents, ...BAR };
}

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
        cafe("2026-12-07", 1000), // Mon: this week
        cafe("2026-12-12", 2501), // Sat: this week
        cafe("2026-12-06", 333), // Sun: last week
      ],
      "week",
      TODAY,
    );

    expect(totals[0]).toEqual({
      start: "2026-12-07",
      label: "Week of Dec 7, 2026",
      ...CAFE,
      totalCents: 3501,
    });
    expect(totals[1]).toEqual({
      start: "2026-11-30",
      label: "Week of Nov 30, 2026",
      ...CAFE,
      totalCents: 333,
    });
  });

  it("lists nothing when there are no shares (#70 AC1)", () => {
    expect(periodTotals([], "week", TODAY)).toEqual([]);
  });

  it("leaves out weeks with no shares (#70 AC1)", () => {
    const totals = periodTotals(
      [
        cafe("2026-12-07", 1000), // this week
        cafe("2026-11-16", 200), // three weeks back; the two weeks between are empty
      ],
      "week",
      TODAY,
    );

    expect(totals.map((t) => t.start)).toEqual(["2026-12-07", "2026-11-16"]);
  });

  it("keeps the 12-week window: the oldest week shown starts Sep 21", () => {
    const totals = periodTotals([cafe("2026-09-21", 1)], "week", TODAY);

    expect(totals.map((t) => t.start)).toEqual(["2026-09-21"]);
    expect(HISTORY_PERIODS).toBe(12);
  });

  it("leaves out shares before the 12th week and after the current week", () => {
    const totals = periodTotals(
      [
        cafe("2026-09-20", 500), // Sun before the oldest week (Sep 21)
        cafe("2026-09-21", 700), // first day of the oldest week
        cafe("2026-12-13", 900), // tomorrow, still this week
        cafe("2026-12-14", 1100), // next week
      ],
      "week",
      TODAY,
    );

    expect(totals.map((t) => t.totalCents)).toEqual([900, 700]);
    expect(totals.reduce((acc, t) => acc + t.totalCents, 0)).toBe(1600);
  });
});

describe("periodTotals by month (#30 AC2, AC3)", () => {
  it("splits at month boundaries, newest first", () => {
    const totals = periodTotals(
      [cafe("2026-11-30", 1200), cafe("2026-12-01", 3400), cafe("2026-12-12", 1)],
      "month",
      TODAY,
    );

    expect(totals[0]).toEqual({
      start: "2026-12-01",
      label: "December 2026",
      ...CAFE,
      totalCents: 3401,
    });
    expect(totals[1]).toEqual({
      start: "2026-11-01",
      label: "November 2026",
      ...CAFE,
      totalCents: 1200,
    });
  });

  it("keeps the 12-month window across the year boundary and leaves out empty months (#70 AC1)", () => {
    const totals = periodTotals(
      [
        cafe("2027-01-03", 50),
        cafe("2026-02-01", 70), // oldest month shown
        cafe("2026-01-31", 90), // a 13th month back: left out
      ],
      "month",
      "2027-01-15",
    );

    expect(totals).toEqual([
      { start: "2027-01-01", label: "January 2027", ...CAFE, totalCents: 50 },
      { start: "2026-02-01", label: "February 2026", ...CAFE, totalCents: 70 },
    ]);
  });
});

describe("periodTotals by venue (#70 AC2)", () => {
  it("gives each venue its own row in a period, newest period first, then by venue name", () => {
    const totals = periodTotals(
      [
        cafe("2026-12-07", 1000),
        bar("2026-12-08", 250),
        cafe("2026-12-12", 1),
        cafe("2026-11-30", 400), // last week: café only
      ],
      "week",
      TODAY,
    );

    expect(totals).toEqual([
      { start: "2026-12-07", label: "Week of Dec 7, 2026", ...BAR, totalCents: 250 },
      { start: "2026-12-07", label: "Week of Dec 7, 2026", ...CAFE, totalCents: 1001 },
      { start: "2026-11-30", label: "Week of Nov 30, 2026", ...CAFE, totalCents: 400 },
    ]);
  });

  it("keeps two venues with the same name apart (grouped by venue id)", () => {
    const otherCafe = { venueId: "v-cafe-2", venueName: "Demo Café" };
    const totals = periodTotals(
      [cafe("2026-12-01", 100), { date: "2026-12-02", amountCents: 200, ...otherCafe }],
      "month",
      TODAY,
    );

    expect(totals.map((t) => [t.venueId, t.totalCents])).toEqual(
      expect.arrayContaining([
        ["v-cafe", 100],
        ["v-cafe-2", 200],
      ]),
    );
    expect(totals).toHaveLength(2);
  });
});

describe("periodTotals leaves out $0.00 rows (#70 AC1)", () => {
  it("leaves out a venue's period whose shares total 0 cents (e.g. a zero-hour entry)", () => {
    const totals = periodTotals(
      [
        cafe("2026-12-07", 0), // zero-hour entry this week at the café
        bar("2026-12-08", 250),
        cafe("2026-11-30", 0), // only a 0-cent share last week
      ],
      "week",
      TODAY,
    );

    expect(totals).toEqual([
      { start: "2026-12-07", label: "Week of Dec 7, 2026", ...BAR, totalCents: 250 },
    ]);
  });
});
