import type { PreviewRow } from "@/server/shift-preview-state";

const COLUMNS = ["name", "role", "hours", "tips"] as const;
const LINE_END = "\r\n";
/** Characters that make spreadsheets treat a cell as a formula. */
const FORMULA_START = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[",\r\n]/;

/** Converts preview rows to CSV with columns name, role, hours, tips (RFC 4180, CRLF). */
export function toSplitCsv(rows: PreviewRow[]): string {
  const lines = [COLUMNS.join(","), ...rows.map(toCsvLine)];
  return lines.map((line) => line + LINE_END).join("");
}

function toCsvLine(row: PreviewRow): string {
  return [
    textField(row.name),
    textField(row.role),
    String(row.hours),
    centsToDollars(row.cents),
  ].join(",");
}

/** Neutralises formula-looking text, then quotes it if it contains CSV special characters. */
function textField(value: string): string {
  const safe = FORMULA_START.test(value) ? `'${value}` : value;
  return NEEDS_QUOTES.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** Integer cents → plain dollars with 2 decimals, e.g. 123456 → "1234.56". String math only. */
function centsToDollars(cents: number): string {
  if (!Number.isSafeInteger(cents) || cents < 0) {
    throw new Error(`Expected a non-negative integer number of cents (got ${cents})`);
  }
  const dollars = Math.floor(cents / 100);
  const remainder = cents % 100;
  return `${dollars}.${String(remainder).padStart(2, "0")}`;
}
