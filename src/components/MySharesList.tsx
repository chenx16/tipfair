import Link from "next/link";
import { Fragment } from "react";
import { formatCents } from "@/lib/money/money";
import { LEFTOVER_CENT_RULE } from "@/lib/split/leftover-rule";
import type { MyShare } from "@/server/shifts/my-shares";

interface MySharesListProps {
  shares: MyShare[];
  /** A filter is applied (#72): an empty list then means nothing matched. */
  filtered?: boolean;
}

/** The signed-in staff member's shares on approved shifts; a leftover cent is marked and explained. */
export function MySharesList({ shares, filtered = false }: MySharesListProps): React.JSX.Element {
  if (shares.length === 0 && filtered) {
    return (
      <p className="text-zinc-600 dark:text-zinc-400">
        No shares match these filters.{" "}
        <Link href="/dashboard" className="underline">
          Clear filters
        </Link>
      </p>
    );
  }
  if (shares.length === 0) {
    return <p className="text-zinc-600 dark:text-zinc-400">No approved shifts yet.</p>;
  }

  const anyLeftover = shares.some((share) => share.leftoverCents > 0);

  return (
    <div>
      <table className="w-full border-collapse text-left text-sm">
        <caption className="sr-only">Your approved shares</caption>
        <thead>
          <tr className="border-b border-zinc-300 dark:border-zinc-700">
            <th scope="col" className="py-2 pr-4">
              Date
            </th>
            <th scope="col" className="py-2 pr-4">
              Venue
            </th>
            <th scope="col" className="py-2 text-right">
              Share
            </th>
          </tr>
        </thead>
        <tbody>
          {shares.map((share) => (
            <Fragment key={share.shiftId}>
              <tr>
                <td className="py-2 pr-4 tabular-nums">{share.date}</td>
                <td className="py-2 pr-4">{share.venueName}</td>
                <td className="py-2 text-right tabular-nums">
                  {formatCents(share.amountCents)}
                  {share.leftoverCents > 0 && (
                    <span className="text-xs text-zinc-600 dark:text-zinc-400">
                      {" "}
                      +{share.leftoverCents}¢ leftover
                    </span>
                  )}
                </td>
              </tr>
              <ShareBreakdownRow share={share} />
            </Fragment>
          ))}
        </tbody>
      </table>
      {anyLeftover && (
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          A leftover cent comes from rounding down. {LEFTOVER_CENT_RULE}
        </p>
      )}
    </div>
  );
}

/** The share's breakdown (#29), in its own row, closed until opened. */
function ShareBreakdownRow({ share }: { share: MyShare }): React.JSX.Element {
  const items: [string, string][] = [
    ["Total tips", formatCents(share.totalCents)],
    ["Your hours", share.hours === null ? "—" : String(share.hours)],
    ["Your points", share.points === null ? "—" : String(share.points)],
    [
      "Your weight / total weight",
      share.weight === null || share.totalWeight === null
        ? "Not recorded for this shift"
        : `${share.weight} / ${share.totalWeight}`,
    ],
    ["Your share", `${formatCents(share.amountCents)} of ${formatCents(share.totalCents)}`],
  ];

  return (
    <tr
      aria-label={`Breakdown of your ${share.date} share at ${share.venueName}`}
      className="border-b border-zinc-200 dark:border-zinc-800"
    >
      <td colSpan={3} className="pb-2">
        <details>
          <summary className="cursor-pointer text-xs text-zinc-600 dark:text-zinc-400">
            Breakdown
          </summary>
          <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-xs">
            {items.map(([term, value]) => (
              <Fragment key={term}>
                <dt className="text-zinc-600 dark:text-zinc-400">{term}</dt>
                <dd className="tabular-nums">{value}</dd>
              </Fragment>
            ))}
          </dl>
          {share.setAsidePercent !== null && (
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              {share.setAsidePercent}% of this shift&apos;s tips was set aside for{" "}
              {share.inSetAside
                ? "your role; your weight is out of your role's total."
                : "another role; your weight is out of everyone else's total."}
            </p>
          )}
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            {share.setAsidePercent === null
              ? "Your share = total tips × your weight ÷ total weight"
              : "Your share = your side's tips × your weight ÷ total weight"}
            , rounded down to the cent, plus any leftover cent.
          </p>
        </details>
      </td>
    </tr>
  );
}
