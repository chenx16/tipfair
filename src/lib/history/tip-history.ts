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
}

/** One week or month of the history. */
export interface PeriodTotal {
  /** First day of the period, YYYY-MM-DD (a Monday, or the 1st of the month). */
  start: string;
  /** e.g. "Week of Dec 7, 2026" or "December 2026". */
  label: string;
  totalCents: number;
}

/** How many periods the history shows. */
export const HISTORY_PERIODS = 12;

/** First day of the period that contains `date`. */
export function periodStart(period: HistoryPeriod, date: string): string {
  void period;
  return date;
}

/**
 * The last HISTORY_PERIODS periods up to and including the one containing `today`, newest
 * first, with each period's total of `shares`. Shares outside those periods are left out;
 * empty periods total 0.
 */
export function periodTotals(
  shares: DatedShare[],
  period: HistoryPeriod,
  today: string,
): PeriodTotal[] {
  void shares;
  void period;
  void today;
  return [];
}
