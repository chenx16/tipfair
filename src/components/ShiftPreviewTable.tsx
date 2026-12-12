import { formatCents } from "@/lib/money/money";
import { LEFTOVER_CENT_RULE } from "@/lib/split/leftover-rule";
import type { PreviewRow } from "@/server/shift-preview-state";
import type { AppliedSetAside } from "@/server/shifts/shift-split";

interface ShiftPreviewTableProps {
  rows: PreviewRow[];
  /** The venue's set-aside, when it applied to this split (#32). */
  setAside?: AppliedSetAside | null;
}

/**
 * Preview of each staff member's share; the footer total is the sum of displayed shares.
 * Rows that got a leftover cent are marked "+1¢", with a note explaining the rule.
 */
export function ShiftPreviewTable({ rows, setAside }: ShiftPreviewTableProps): React.JSX.Element {
  const sumCents = rows.reduce((acc, row) => acc + row.cents, 0);
  const leftoverCents = rows.reduce((acc, row) => acc + row.leftoverCents, 0);

  return (
    <div>
      <table className="w-full border-collapse text-left text-sm">
        <caption className="mb-2 text-left text-base font-semibold">Split preview</caption>
        <thead>
          <tr className="border-b border-zinc-300 dark:border-zinc-700">
            <th scope="col" className="py-2 pr-4">
              Name
            </th>
            <th scope="col" className="py-2 pr-4 text-right">
              Hours
            </th>
            <th scope="col" className="py-2 pr-4 text-right">
              Points
            </th>
            <th scope="col" className="py-2 text-right">
              Share
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name} className="border-b border-zinc-200 dark:border-zinc-800">
              <th scope="row" className="py-2 pr-4 font-normal">
                {row.name}
              </th>
              <td className="py-2 pr-4 text-right tabular-nums">{row.hours}</td>
              <td className="py-2 pr-4 text-right tabular-nums">{row.points}</td>
              <td className="py-2 text-right tabular-nums">
                {formatCents(row.cents)}
                {row.leftoverCents > 0 && (
                  <span className="text-xs text-zinc-600 dark:text-zinc-400">
                    {" "}
                    +{row.leftoverCents}¢
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-semibold">
            <th scope="row" colSpan={3} className="py-2 pr-4">
              Total
            </th>
            <td className="py-2 text-right tabular-nums">{formatCents(sumCents)}</td>
          </tr>
        </tfoot>
      </table>
      {setAside && (
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          {setAside.staffRoleName} keeps {setAside.percent}% of the tips (
          {formatCents(setAside.cents)}), shared among {setAside.staffRoleName} staff by the rule.
        </p>
      )}
      {leftoverCents > 0 && (
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Rounding down left {leftoverCents}¢. {LEFTOVER_CENT_RULE}
        </p>
      )}
    </div>
  );
}
