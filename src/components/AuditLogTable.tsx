import type { AuditEntry } from "@/server/audit/list-audit-log";

const COLUMNS = ["When (UTC)", "Who", "What", "Before", "After", "Reason"];

/** The venue's audit log, read-only: no edit or delete controls (#31). */
export function AuditLogTable({ entries }: { entries: AuditEntry[] }): React.JSX.Element {
  if (entries.length === 0) {
    return <p className="text-zinc-600 dark:text-zinc-400">No changes recorded yet.</p>;
  }

  return (
    <table className="w-full border-collapse text-left text-sm">
      <caption className="sr-only">Audit log</caption>
      <thead>
        <tr className="border-b border-zinc-300 dark:border-zinc-700">
          {COLUMNS.map((column) => (
            <th key={column} scope="col" className="py-2 pr-4 align-bottom">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {entries.map((entry) => (
          <tr key={entry.id} className="border-b border-zinc-200 align-top dark:border-zinc-800">
            <td className="py-2 pr-4 whitespace-nowrap tabular-nums">{formatWhen(entry.at)}</td>
            <td className="py-2 pr-4">{entry.who}</td>
            <td className="py-2 pr-4">
              {entry.action}{" "}
              <span className="text-zinc-500">
                {entry.entityType} {entry.entityId}
              </span>
            </td>
            <td className="max-w-xs py-2 pr-4 font-mono text-xs break-all">
              {entry.before ?? "—"}
            </td>
            <td className="max-w-xs py-2 pr-4 font-mono text-xs break-all">{entry.after ?? "—"}</td>
            <td className="py-2">{entry.reason ?? "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** "2026-12-12T09:30:00.000Z" → "2026-12-12 09:30" (UTC). */
function formatWhen(iso: string): string {
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)}`;
}
