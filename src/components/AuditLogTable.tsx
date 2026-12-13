import type { AuditEntry } from "@/server/audit/list-audit-log";

const COLUMNS = ["When (UTC)", "Who", "What", "Change", "Reason"];

/**
 * The venue's audit log, read-only: no edit or delete controls (#31). Each row reads as a
 * plain-language change, with the stored JSON kept under "Raw data" (#75).
 */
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
              {entry.summary ? (
                <>
                  <span className="font-medium">{entry.summary.title}</span>
                  <span className="text-zinc-500"> · {entry.summary.subject}</span>
                </>
              ) : (
                <>
                  {entry.action}{" "}
                  <span className="text-zinc-500">
                    {entry.entityType} {entry.entityId}
                  </span>
                </>
              )}
            </td>
            <td className="py-2 pr-4">
              {entry.summary ? <Change entry={entry} /> : <RawJson entry={entry} />}
            </td>
            <td className="py-2">{entry.reason ?? "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The summary's lines, with the stored JSON under a collapsed "Raw data". */
function Change({ entry }: { entry: AuditEntry }): React.JSX.Element {
  const lines = entry.summary?.lines ?? [];
  return (
    <div className="flex flex-col gap-1">
      {lines.length === 0 ? (
        <p className="text-zinc-500">No field changed.</p>
      ) : (
        <ul className="flex flex-col gap-0.5">
          {lines.map((line, index) => (
            // Lines can repeat (two members with the same name), so the position is the key.
            <li key={index} className="tabular-nums">
              {line}
            </li>
          ))}
        </ul>
      )}
      <details className="text-xs text-zinc-500">
        <summary className="cursor-pointer">Raw data</summary>
        <RawJson entry={entry} />
      </details>
    </div>
  );
}

/** The stored before and after JSON, as text (React escapes it). */
function RawJson({ entry }: { entry: AuditEntry }): React.JSX.Element {
  return (
    <dl className="max-w-md font-mono text-xs break-all">
      <div>
        <dt className="inline font-sans font-medium">Before: </dt>
        <dd className="inline">{entry.before ?? "—"}</dd>
      </div>
      <div>
        <dt className="inline font-sans font-medium">After: </dt>
        <dd className="inline">{entry.after ?? "—"}</dd>
      </div>
    </dl>
  );
}

/** "2026-12-12T09:30:00.000Z" → "2026-12-12 09:30" (UTC). */
function formatWhen(iso: string): string {
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)}`;
}
