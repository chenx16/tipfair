"use client";

import { toSplitCsv } from "@/lib/export/split-csv";
import type { PreviewRow } from "@/server/shift-preview-state";

const FILE_NAME = "shift-split.csv";

interface ExportCsvButtonProps {
  rows: PreviewRow[] | null;
}

/** Downloads the shift's split preview as a CSV file. */
export function ExportCsvButton({ rows }: ExportCsvButtonProps): React.JSX.Element {
  return (
    <button
      type="button"
      disabled={rows === null}
      onClick={() => downloadCsv(toSplitCsv(rows ?? []))}
      className="self-start rounded border border-zinc-300 px-3 py-1 text-sm disabled:opacity-60 dark:border-zinc-700"
    >
      Export CSV
    </button>
  );
}

function downloadCsv(csv: string): void {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = FILE_NAME;
  link.click();
  URL.revokeObjectURL(url);
}
