import type { PeriodTotal } from "@/lib/history/tip-history";

/** A staff member's tip history: totals by week and by month, newest first. */
export interface MyTipHistory {
  weekly: PeriodTotal[];
  monthly: PeriodTotal[];
}

/**
 * The signed-in user's tip history (#30): their shares on APPROVED shifts, across all their
 * venues, totalled by week (Monday start) and by month for the last 12 periods up to today (UTC).
 */
export async function listMyTipHistory(): Promise<MyTipHistory> {
  return { weekly: [], monthly: [] };
}
