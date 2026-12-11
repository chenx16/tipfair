import { formatCents } from "@/lib/money/money";
import type { RoleTotal } from "@/lib/split/totals-by-role";

interface RoleTotalsTableProps {
  totals: RoleTotal[];
}

/** Summary of the shift's tips per role. Only roles present in the shift are passed in. */
export function RoleTotalsTable({ totals }: RoleTotalsTableProps): React.JSX.Element {
  return (
    <table className="w-full border-collapse text-left text-sm">
      <caption className="mb-2 text-left text-base font-semibold">Totals by role</caption>
      <thead>
        <tr className="border-b border-zinc-300 dark:border-zinc-700">
          <th scope="col" className="py-2 pr-4">
            Role
          </th>
          <th scope="col" className="py-2 text-right">
            Total
          </th>
        </tr>
      </thead>
      <tbody>
        {totals.map(({ role, cents }) => (
          <tr key={role} className="border-b border-zinc-200 dark:border-zinc-800">
            <th scope="row" className="py-2 pr-4 font-normal">
              {role}
            </th>
            <td className="py-2 text-right tabular-nums">{formatCents(cents)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
