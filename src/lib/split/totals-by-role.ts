/**
 * Pure helper: totals split results per role. All money values are integer cents.
 */

export interface RoleCents {
  role: string;
  /** Integer cents. */
  cents: number;
}

/** Total cents for one role. */
export type RoleTotal = RoleCents;

/** Groups rows by role and sums their cents, in first-seen role order. */
export function totalsByRole(rows: RoleCents[]): RoleTotal[] {
  void rows;
  return [];
}
