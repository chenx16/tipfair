import { z } from "zod";
import { parseDollarsToCents } from "@/lib/money/money";

const DOLLAR_AMOUNT = /^\d+(\.\d{1,2})?$/;
const NUMBER = /^-?\d+(\.\d+)?$/;
const AT_MOST_2_DECIMALS = /^-?\d+(\.\d{1,2})?$/; // ShiftEntry.hours is Decimal(5,2)
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
/** A record id (cuid or seeded id) as bound by a page or form. */
export const ID = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_TOTAL_CENTS = 100_000_000; // $1,000,000.00
const MAX_HOURS = 24;
export const MAX_ENTRIES = 100;
const MIN_YEAR = 2000;
const MAX_YEAR = 2100;
const ROW_FIELDS = ["membershipId", "hours"] as const;
const ROW_KEY = new RegExp(`^entries\\.(\\d+)\\.(${ROW_FIELDS.join("|")})$`);

type RowField = (typeof ROW_FIELDS)[number];

/** Raw string values of one staff row, as submitted by the form. */
export type ShiftRowValues = Record<RowField, string>;

/** Raw string values of the whole form, as submitted. */
export interface ShiftFormValues {
  venueId: string;
  /** YYYY-MM-DD. */
  date: string;
  total: string;
  entries: ShiftRowValues[];
}

/** A dollar amount string → integer cents, at most $1,000,000.00. */
export const totalSchema = z
  .string()
  .trim()
  .regex(DOLLAR_AMOUNT, "Enter an amount like 123.45")
  .transform(parseDollarsToCents)
  // The regex already rules out negative and fractional cents; the pipe states it too (#61).
  .pipe(z.number().int().nonnegative().max(MAX_TOTAL_CENTS, "Total must be at most $1,000,000.00"));

const hoursSchema = z
  .string()
  .trim()
  .min(1, "Hours is required")
  .regex(NUMBER, "Hours must be a number")
  .regex(AT_MOST_2_DECIMALS, "Hours can have at most 2 decimals")
  .transform(Number)
  .pipe(
    z
      .number()
      .min(0, "Hours cannot be negative")
      .max(MAX_HOURS, `Hours must be at most ${MAX_HOURS}`),
  );

/** A real calendar date, YYYY-MM-DD, between 2000 and 2100. */
const dateSchema = z.string().refine(isPlausibleDate, "Enter the shift date");

/** One staff row: a membership id and its hours. */
export const entrySchema = z.object({
  membershipId: z.string().regex(ID, "Choose a staff member"),
  hours: hoursSchema,
});

/**
 * Validates the shift form and converts the total to integer cents. Only ids and numbers
 * come from the client: names and points are looked up on the server from the venue's roster.
 */
export const shiftPreviewSchema = z
  .object({
    venueId: z.string().regex(ID, "Unknown venue"),
    date: dateSchema,
    total: totalSchema,
    entries: z
      .array(entrySchema)
      .min(1, "Add at least one staff member")
      .max(MAX_ENTRIES, `A shift can have at most ${MAX_ENTRIES} staff members`),
  })
  .superRefine(({ entries }, ctx) => refineUniqueMembers(entries, ctx))
  .transform(({ venueId, date, total, entries }) => ({
    venueId,
    date,
    totalCents: total,
    entries,
  }));

export type ShiftPreview = z.output<typeof shiftPreviewSchema>;

/** Adds an issue for each staff member who appears more than once. */
export function refineUniqueMembers(
  entries: { membershipId: string }[],
  ctx: z.RefinementCtx,
): void {
  const seen = new Set<string>();
  entries.forEach((entry, i) => {
    if (seen.has(entry.membershipId)) {
      ctx.addIssue({
        code: "custom",
        path: ["entries", i, "membershipId"],
        message: "Each staff member can appear only once",
      });
    }
    seen.add(entry.membershipId);
  });
}

/** Maps Zod issues to `{ "entries.1.hours": message }`, keeping the first message per field. */
export function toFieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!(key in errors)) {
      errors[key] = issue.message;
    }
  }
  return errors;
}

/** Rebuilds the form values from flat `entries.N.field` keys, ordered by N. */
export function formDataToShiftInput(formData: FormData): ShiftFormValues {
  const rows = new Map<number, ShiftRowValues>();
  for (const [key, value] of formData.entries()) {
    const match = ROW_KEY.exec(key);
    if (!match || typeof value !== "string") continue;
    const index = Number(match[1]);
    const row = rows.get(index) ?? { membershipId: "", hours: "" };
    row[match[2] as RowField] = value;
    rows.set(index, row);
  }
  const entries = [...rows.entries()].sort(([a], [b]) => a - b).map(([, row]) => row);
  return {
    venueId: stringValue(formData.get("venueId")),
    date: stringValue(formData.get("date")),
    total: stringValue(formData.get("total")),
    entries,
  };
}

function isPlausibleDate(text: string): boolean {
  const match = ISO_DATE.exec(text);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  if (year < MIN_YEAR || year > MAX_YEAR) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** A form value as a string ("" when missing or a file). */
export function stringValue(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value : "";
}
