"use client";

import type { PeriodTotal } from "@/lib/history/tip-history";

interface TipHistoryProps {
  weekly: PeriodTotal[];
  monthly: PeriodTotal[];
}

/** The staff member's tip totals, by week or by month (#30). */
export function TipHistory({ weekly, monthly }: TipHistoryProps): React.JSX.Element {
  void weekly;
  void monthly;
  return <div />;
}
