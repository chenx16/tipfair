"use client";

import { useState } from "react";
import { formatCents } from "@/lib/money/money";
import type { HistoryPeriod, PeriodTotal } from "@/lib/history/tip-history";

interface TipHistoryProps {
  weekly: PeriodTotal[];
  monthly: PeriodTotal[];
}

const VIEWS: { period: HistoryPeriod; button: string; heading: string }[] = [
  { period: "week", button: "Weekly", heading: "Week" },
  { period: "month", button: "Monthly", heading: "Month" },
];

/** The staff member's tip totals per venue, by week or by month (#30, #70). Weekly by default. */
export function TipHistory({ weekly, monthly }: TipHistoryProps): React.JSX.Element {
  const [period, setPeriod] = useState<HistoryPeriod>("week");
  const totals = period === "week" ? weekly : monthly;
  const { heading } = VIEWS.find((view) => view.period === period)!;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        {VIEWS.map((view) => (
          <button
            key={view.period}
            type="button"
            aria-pressed={period === view.period}
            onClick={() => setPeriod(view.period)}
            className="rounded border border-zinc-300 px-3 py-1 text-sm aria-pressed:bg-zinc-900 aria-pressed:text-white dark:border-zinc-700 dark:aria-pressed:bg-zinc-100 dark:aria-pressed:text-zinc-900"
          >
            {view.button}
          </button>
        ))}
      </div>
      {totals.length === 0 ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">No tips yet.</p>
      ) : (
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">Tip history by {period}</caption>
          <thead>
            <tr className="border-b border-zinc-300 dark:border-zinc-700">
              <th scope="col" className="py-2 pr-4">
                {heading}
              </th>
              <th scope="col" className="py-2 pr-4">
                Venue
              </th>
              <th scope="col" className="py-2 text-right">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {totals.map((total) => (
              <tr
                key={`${total.start}|${total.venueId}`}
                className="border-b border-zinc-200 dark:border-zinc-800"
              >
                <th scope="row" className="py-2 pr-4 font-normal">
                  {total.label}
                </th>
                <td className="py-2 pr-4">{total.venueName}</td>
                <td className="py-2 text-right tabular-nums">{formatCents(total.totalCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
