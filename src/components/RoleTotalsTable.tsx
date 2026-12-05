import type { RoleTotal } from "@/lib/split/totals-by-role";

interface RoleTotalsTableProps {
  totals: RoleTotal[];
}

/** Summary of the shift's tips per role. */
export function RoleTotalsTable({ totals }: RoleTotalsTableProps): React.JSX.Element | null {
  void totals;
  return null;
}
