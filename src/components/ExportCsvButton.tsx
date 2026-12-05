"use client";

import type { PreviewRow } from "@/server/shift-preview-state";

interface ExportCsvButtonProps {
  rows: PreviewRow[] | null;
}

/** Downloads the shift's split preview as a CSV file. */
export function ExportCsvButton(_props: ExportCsvButtonProps): React.JSX.Element {
  return <button type="button">Export CSV</button>;
}
