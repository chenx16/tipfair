import { formatCents } from "@/lib/money/money";
import { LEFTOVER_CENT_RULE } from "@/lib/split/leftover-rule";
import type { MyShare } from "@/server/shifts/my-shares";

interface MySharesListProps {
  shares: MyShare[];
}

/** The signed-in staff member's shares on approved shifts; a leftover cent is marked and explained. */
export function MySharesList({ shares }: MySharesListProps): React.JSX.Element {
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
            <tr key={share.shiftId} className="border-b border-zinc-200 dark:border-zinc-800">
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
