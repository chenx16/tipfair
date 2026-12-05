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
  const totals = new Map<string, number>();
  for (const { role, cents } of rows) {
    validateCents(role, cents);
    totals.set(role, (totals.get(role) ?? 0) + cents);
  }
  return [...totals].map(([role, cents]) => ({ role, cents }));
}

function validateCents(role: string, cents: number): void {
  if (!Number.isSafeInteger(cents)) {
    throw new Error(`Cents must be an integer for role ${role} (got ${cents})`);
  }
  if (cents < 0) {
    throw new Error(`Cents must not be negative for role ${role} (got ${cents})`);
  }
}
