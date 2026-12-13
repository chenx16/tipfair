import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { oldestPeriodStart, periodStart, periodTotals, type HistoryPeriod } from "./tip-history";

const TODAY = "2026-12-12";
const DAY_MS = 24 * 60 * 60 * 1000;

/** A date within roughly 14 months either side of TODAY. */
const dateArb = fc
  .integer({ min: -430, max: 430 })
  .map((offset) =>
    new Date(Date.parse(`${TODAY}T00:00:00Z`) + offset * DAY_MS).toISOString().slice(0, 10),
  );

const sharesArb = fc.array(
  fc.record({
    date: dateArb,
    amountCents: fc.integer({ min: 0, max: 1_000_000 }),
    venueId: fc.constantFrom("v-a", "v-b", "v-c"),
    venueName: fc.constant("Venue"),
  }),
  { maxLength: 60 },
);

describe("periodTotals properties (#30 AC2)", () => {
  for (const period of ["week", "month"] as HistoryPeriod[]) {
    it(`${period}: totals add up to the shares inside the range, in whole cents`, () => {
      fc.assert(
        fc.property(sharesArb, (shares) => {
          const totals = periodTotals(shares, period, TODAY);
          const oldest = oldestPeriodStart(period, TODAY);
          const current = periodStart(period, TODAY);
          const inRange = shares.filter((share) => {
            const start = periodStart(period, share.date);
            return start >= oldest && start <= current;
          });

          const sum = totals.reduce((acc, t) => acc + t.totalCents, 0);
          expect(sum).toBe(inRange.reduce((acc, s) => acc + s.amountCents, 0));
          expect(totals.every((t) => Number.isSafeInteger(t.totalCents))).toBe(true);
          // #70 AC2: each venue's rows add up to that venue's shares in range.
          for (const venueId of ["v-a", "v-b", "v-c"]) {
            const venueSum = totals
              .filter((t) => t.venueId === venueId)
              .reduce((acc, t) => acc + t.totalCents, 0);
            const expected = inRange
              .filter((s) => s.venueId === venueId)
              .reduce((acc, s) => acc + s.amountCents, 0);
            expect(venueSum).toBe(expected);
          }
        }),
      );
    });
  }
});
