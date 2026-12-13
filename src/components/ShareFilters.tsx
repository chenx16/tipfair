import Link from "next/link";
import type { ShareFilterResult } from "@/lib/validation/share-filter-schema";
import { errorProps, FieldError, inputClass } from "./form-fields";

interface ShareFiltersProps {
  values: ShareFilterResult["values"];
  errors: ShareFilterResult["errors"];
  venues: { venueId: string; venueName: string }[];
}

/** Filters for "Your shares" (#72): a plain GET form, so the filters live in the URL. */
export function ShareFilters({ values, errors, venues }: ShareFiltersProps): React.JSX.Element {
  const fieldErrors: Record<string, string> = { ...errors };
  const anySet = Object.values(values).some((value) => value !== "");

  return (
    <form
      method="get"
      action="/dashboard"
      aria-label="Filter your shares"
      className="flex flex-wrap items-end gap-3 text-sm"
    >
      <Field label="From" name="from" errors={fieldErrors}>
        <input
          id="share-filter-from"
          type="date"
          name="from"
          defaultValue={values.from}
          className={inputClass}
          {...errorProps("from", fieldErrors)}
        />
      </Field>
      <Field label="To" name="to" errors={fieldErrors}>
        <input
          id="share-filter-to"
          type="date"
          name="to"
          defaultValue={values.to}
          className={inputClass}
          {...errorProps("to", fieldErrors)}
        />
      </Field>
      <Field label="Venue" name="venue" errors={fieldErrors}>
        <select
          id="share-filter-venue"
          name="venue"
          defaultValue={values.venue}
          className={inputClass}
          {...errorProps("venue", fieldErrors)}
        >
          <option value="">All venues</option>
          {venues.map((venue) => (
            <option key={venue.venueId} value={venue.venueId}>
              {venue.venueName}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Min $" name="min" errors={fieldErrors}>
        <input
          id="share-filter-min"
          inputMode="decimal"
          name="min"
          defaultValue={values.min}
          placeholder="0.00"
          className={`${inputClass} w-24`}
          {...errorProps("min", fieldErrors)}
        />
      </Field>
      <Field label="Max $" name="max" errors={fieldErrors}>
        <input
          id="share-filter-max"
          inputMode="decimal"
          name="max"
          defaultValue={values.max}
          placeholder="0.00"
          className={`${inputClass} w-24`}
          {...errorProps("max", fieldErrors)}
        />
      </Field>
      <button type="submit" className="rounded bg-foreground px-3 py-1 font-medium text-background">
        Filter
      </button>
      {anySet && (
        <Link href="/dashboard" className="py-1 underline">
          Clear filters
        </Link>
      )}
    </form>
  );
}

interface FieldProps {
  label: string;
  name: string;
  errors: Record<string, string>;
  children: React.ReactNode;
}

/** A labelled filter field with its error message underneath. */
function Field({ label, name, errors, children }: FieldProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={`share-filter-${name}`} className="font-medium">
        {label}
      </label>
      {children}
      <FieldError name={name} errors={errors} />
    </div>
  );
}
