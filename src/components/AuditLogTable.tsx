import type { AuditEntry } from "@/server/audit/list-audit-log";

/** The venue's audit log, read-only (#31). */
export function AuditLogTable({ entries }: { entries: AuditEntry[] }): React.JSX.Element {
  void entries;
  return <div />;
}
