/** Filters for the staff member's "Your shares" list (#72), read from the dashboard URL. */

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

/** Parses the dashboard's search params into a share filter. */
export function parseShareFilter(params: RawSearchParams): ShareFilterResult {
  void params;
  return { filter: {}, errors: {}, values: { from: "", to: "", venue: "", min: "", max: "" } };
}
