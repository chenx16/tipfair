/** Filters for the staff member's "Your shares" list (#72), read from the dashboard URL. */
import { z } from "zod";
import { parseDollarsToCents } from "@/lib/money/money";

/** The URL search params as Next passes them to a page. */
export type RawSearchParams = Record<string, string | string[] | undefined>;

/** The filter fields, by their URL param name. */
export type ShareFilterField = "from" | "to" | "venue" | "min" | "max";

/** A parsed, valid filter. Every field is optional; an empty object means no filter. */
export interface ShareFilter {
  /** First shift date to include, YYYY-MM-DD. */
  from?: string;
  /** Last shift date to include, YYYY-MM-DD. */
  to?: string;
  venueId?: string;
  /** Smallest share to include, integer cents. */
  minCents?: number;
  /** Largest share to include, integer cents. */
  maxCents?: number;
}

export interface ShareFilterResult {
  /** The filter to apply: empty when any value is invalid. */
  filter: ShareFilter;
  /** One message per invalid field. */
  errors: Partial<Record<ShareFilterField, string>>;
  /** The raw values, trimmed, to show back in the form. */
  values: Record<ShareFilterField, string>;
}

const FIELDS: ShareFilterField[] = ["from", "to", "venue", "min", "max"];
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DOLLAR_AMOUNT = /^\d+(\.\d{1,2})?$/;
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_CENTS = 100_000_000; // $1,000,000.00

const DATE_MESSAGE = "Enter a date like 2026-12-01";
const AMOUNT_MESSAGE = "Enter an amount like 12.50";
const VENUE_MESSAGE = "Pick a venue from the list";

/** The message for a param given more than once. */
const MULTIPLE_MESSAGE: Record<ShareFilterField, string> = {
  from: DATE_MESSAGE,
  to: DATE_MESSAGE,
  venue: VENUE_MESSAGE,
  min: AMOUNT_MESSAGE,
  max: AMOUNT_MESSAGE,
};

/** A real calendar date, YYYY-MM-DD, years 2000–2100. */
function isCalendarDate(text: string): boolean {
  const match = ISO_DATE.exec(text);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    year >= 2000 &&
    year <= 2100 &&
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

const dateSchema = z.string().refine(isCalendarDate, DATE_MESSAGE).optional();
const amountSchema = z
  .string()
  .regex(DOLLAR_AMOUNT, AMOUNT_MESSAGE)
  .transform(parseDollarsToCents)
  .pipe(z.number().int().nonnegative().max(MAX_CENTS, "Amount must be at most $1,000,000.00"))
  .optional();

const shareFilterSchema = z
  .object({
    from: dateSchema,
    to: dateSchema,
    venue: z.string().regex(ID, VENUE_MESSAGE).optional(),
    min: amountSchema,
    max: amountSchema,
  })
  .superRefine((value, ctx) => {
    if (value.from && value.to && value.from > value.to) {
      ctx.addIssue({ code: "custom", path: ["to"], message: "To must be on or after From" });
    }
    if (value.min !== undefined && value.max !== undefined && value.min > value.max) {
      ctx.addIssue({ code: "custom", path: ["max"], message: "Max must be at least Min" });
    }
  });

/**
 * Parses the dashboard's search params into a share filter (#72). Blank params are not set;
 * a param given twice is invalid. If any field is invalid, no filter is applied.
 */
export function parseShareFilter(params: RawSearchParams): ShareFilterResult {
  const values = { from: "", to: "", venue: "", min: "", max: "" };
  const errors: ShareFilterResult["errors"] = {};
  const input: Partial<Record<ShareFilterField, string>> = {};
  for (const field of FIELDS) {
    const raw = params[field];
    if (Array.isArray(raw)) {
      errors[field] = MULTIPLE_MESSAGE[field];
      continue;
    }
    const text = (raw ?? "").trim();
    values[field] = text;
    if (text !== "") input[field] = text;
  }

  const parsed = shareFilterSchema.safeParse(input);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as ShareFilterField;
      errors[field] ??= issue.message;
    }
  }
  if (!parsed.success || Object.keys(errors).length > 0) {
    return { filter: {}, errors, values };
  }

  const { from, to, venue, min, max } = parsed.data;
  const filter: ShareFilter = {};
  if (from !== undefined) filter.from = from;
  if (to !== undefined) filter.to = to;
  if (venue !== undefined) filter.venueId = venue;
  if (min !== undefined) filter.minCents = min;
  if (max !== undefined) filter.maxCents = max;
  return { filter, errors, values };
}

/** Shares per page of "Your shares" (#74). */
export const SHARES_PAGE_SIZE = 50;

/** The "Your shares" page to show (#74), from the `page` search param. */
export interface SharePageResult {
  /** 1-based page number; 1 when the param is missing or invalid. */
  page: number;
  /** A message when the param is invalid. */
  error?: string;
}

/** Parses the dashboard's `page` search param (#74). */
export function parseSharePage(params: RawSearchParams): SharePageResult {
  const raw = params.page;
  if (Array.isArray(raw)) return { page: 1, error: PAGE_MESSAGE };
  const text = (raw ?? "").trim();
  if (text === "") return { page: 1 };
  const parsed = pageSchema.safeParse(text);
  return parsed.success ? { page: parsed.data } : { page: 1, error: PAGE_MESSAGE };
}

const PAGE_MESSAGE = "Pick a page from the list";
export const MAX_PAGE = 10_000;
const pageSchema = z
  .string()
  .regex(/^\d+$/, PAGE_MESSAGE)
  .transform(Number)
  .pipe(z.number().int().min(1, PAGE_MESSAGE).max(MAX_PAGE, PAGE_MESSAGE));
