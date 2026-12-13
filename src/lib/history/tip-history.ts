/**
 * Pure tip-history helpers (#30): a staff member's shares totalled by week (Monday start) or
 * month, in integer cents. Dates are plain "YYYY-MM-DD" strings (shift dates, UTC). No I/O.
 */

export type HistoryPeriod = "week" | "month";

/** One share as the history needs it. */
export interface DatedShare {
  /** Shift date, YYYY-MM-DD. */
  date: string;
  amountCents: number;
  venueId: string;
  venueName: string;
}

/** One week or month of the history. */
export interface PeriodTotal {
  /** First day of the period, YYYY-MM-DD (a Monday, or the 1st of the month). */
  start: string;
  /** e.g. "Week of Dec 7, 2026" or "December 2026". */
  label: string;
  venueId: string;
  venueName: string;
  totalCents: number;
}

/** How many periods the history shows. */
export const HISTORY_PERIODS = 12;

const DAY_MS = 24 * 60 * 60 * 1000;

const WEEK_LABEL = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  month: "short",
  day: "numeric",
  year: "numeric",
});
const MONTH_LABEL = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  month: "long",
  year: "numeric",
});

function toUtc(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

function toDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** First day of the period that contains `date`. */
export function periodStart(period: HistoryPeriod, date: string): string {
  const day = toUtc(date);
  if (period === "month") return `${date.slice(0, 7)}-01`;
  const daysSinceMonday = (day.getUTCDay() + 6) % 7;
  return toDateString(new Date(day.getTime() - daysSinceMonday * DAY_MS));
}

/** Start of the period `back` periods before the one starting at `start`. */
function periodBefore(period: HistoryPeriod, start: string, back: number): string {
  const day = toUtc(start);
  if (period === "week") return toDateString(new Date(day.getTime() - back * 7 * DAY_MS));
  return toDateString(new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() - back, 1)));
}

/** First day of the period after the one that contains `date` (an exclusive end bound). */
export function nextPeriodStart(period: HistoryPeriod, date: string): string {
  return periodBefore(period, periodStart(period, date), -1);
}

function periodLabel(period: HistoryPeriod, start: string): string {
  return period === "week"
    ? `Week of ${WEEK_LABEL.format(toUtc(start))}`
    : MONTH_LABEL.format(toUtc(start));
}

/** Start of the oldest period the history shows: HISTORY_PERIODS - 1 periods before today's. */
export function oldestPeriodStart(period: HistoryPeriod, today: string): string {
  return periodBefore(period, periodStart(period, today), HISTORY_PERIODS - 1);
}

/**
 * The totals of `shares` for each of the last HISTORY_PERIODS periods up to and including the
 * one containing `today`, newest first. Shares outside those periods are left out, and so are
 * periods with no shares (#70).
 */
export function periodTotals(
  shares: DatedShare[],
  period: HistoryPeriod,
  today: string,
): PeriodTotal[] {
  const oldest = oldestPeriodStart(period, today);
  const current = periodStart(period, today);
  const totals = new Map<string, number>();
  for (const share of shares) {
    const start = periodStart(period, share.date);
    if (start < oldest || start > current) continue;
    totals.set(start, (totals.get(start) ?? 0) + share.amountCents);
  }
  return [...totals]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([start, totalCents]) => ({
      start,
      label: periodLabel(period, start),
      venueId: "",
      venueName: "",
      totalCents,
    }));
}
