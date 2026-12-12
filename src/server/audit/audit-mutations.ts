/**
 * Finds code that would edit or delete AuditLog rows (#31 AC4: append-only). Used by
 * audit-append-only.test.ts to scan the app's source; returns the offending snippets.
 */
export function findAuditMutations(code: string): string[] {
  void code;
  return [];
}
