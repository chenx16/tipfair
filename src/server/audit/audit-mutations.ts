/**
 * Finds code that would edit or delete AuditLog rows (#31 AC4: append-only). Used by
 * audit-append-only.test.ts to scan the app's source; returns the offending snippets.
 */
export function findAuditMutations(code: string): string[] {
  return [...code.matchAll(PRISMA_MUTATION), ...code.matchAll(RAW_SQL_MUTATION)].map(
    (match) => match[0],
  );
}

/** A Prisma call that edits or deletes rows of the AuditLog model. */
const PRISMA_MUTATION = /\bauditLog\s*\.\s*(?:update|updateMany|delete|deleteMany|upsert)\s*\(/g;

/** Raw SQL that updates, deletes from or truncates the "AuditLog" table. */
const RAW_SQL_MUTATION = /\b(?:UPDATE|DELETE\s+FROM|TRUNCATE(?:\s+TABLE)?)\s+"AuditLog"/gi;
