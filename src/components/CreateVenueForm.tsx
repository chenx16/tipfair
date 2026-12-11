"use client";

import { useActionState } from "react";
import { createVenue } from "@/server/venues/create-venue";
import { initialCreateVenueState } from "@/server/venues/create-venue-state";
import { FieldError, errorProps, inputClass } from "./form-fields";

/** Any signed-in user can create a venue and becomes its OWNER. */
export function CreateVenueForm(): React.JSX.Element {
  const [state, formAction, pending] = useActionState(createVenue, initialCreateVenueState);
  const errors = state.status === "invalid" ? state.fieldErrors : {};

  return (
    <form action={formAction} noValidate className="flex flex-col gap-2 sm:flex-row sm:items-start">
      <div className="flex flex-1 flex-col gap-1">
        <label htmlFor="venue-name" className="sr-only">
          Venue name
        </label>
        <input
          id="venue-name"
          name="name"
          placeholder="e.g. Corner Café"
          defaultValue={state.status === "invalid" ? state.values.name : ""}
          className={inputClass}
          {...errorProps("name", errors)}
        />
        <FieldError name="name" errors={errors} />
        {state.status === "invalid" && state.formError && (
          <p role="alert" className="text-sm text-red-700 dark:text-red-400">
            {state.formError}
          </p>
        )}
      </div>
      <button
        type="submit"
        disabled={pending}
        className="rounded bg-foreground px-4 py-1.5 text-sm font-medium text-background disabled:opacity-60"
      >
        {pending ? "Creating…" : "Create venue"}
      </button>
    </form>
  );
}
