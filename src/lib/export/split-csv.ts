import type { PreviewRow } from "@/server/shift-preview-state";

const COLUMNS = ["name", "role", "hours", "tips"] as const;
const LINE_END = "\r\n";

/** Converts preview rows to CSV with columns name, role, hours, tips (RFC 4180, CRLF). */
export function toSplitCsv(rows: PreviewRow[]): string {
  const lines = [COLUMNS.join(","), ...rows.map(toCsvLine)];
  return lines.map((line) => line + LINE_END).join("");
}

function toCsvLine(row: PreviewRow): string {
  return [row.name, row.role, String(row.hours), centsToDollars(row.cents)].join(",");
}

/** Integer cents → plain dollars with 2 decimals, e.g. 123456 → "1234.56". String math only. */
function centsToDollars(cents: number): string {
  const dollars = Math.floor(cents / 100);
  const remainder = cents % 100;
  return `${dollars}.${String(remainder).padStart(2, "0")}`;
}
