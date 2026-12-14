"use client";

import { useActionState } from "react";
import type { VenueAdminState } from "@/server/venues/venue-admin-state";
import { initialVenueAdminState } from "@/server/venues/venue-admin-state";
import { FieldError, errorProps, inputClass } from "./form-fields";

type AdminAction = (state: VenueAdminState, formData: FormData) => Promise<VenueAdminState>;

function FormError({ state }: { state: VenueAdminState }): React.JSX.Element | null {
  if (state.status !== "invalid" || !state.formError) return null;
  return (
    <p role="alert" className="text-sm text-red-700">
      {state.formError}
    </p>
  );
}

/** Owner-only: rename the venue. `action` is `renameVenue` bound to the venue by the page. */
export function RenameVenueForm({
  action,
  venueName,
}: {
  action: AdminAction;
  venueName: string;
}): React.JSX.Element {
  const [state, formAction, pending] = useActionState(action, initialVenueAdminState);
  const errors = state.status === "invalid" ? state.fieldErrors : {};
  return (
    <form action={formAction} noValidate className="flex flex-col gap-2 sm:flex-row sm:items-start">
      <div className="flex flex-1 flex-col gap-1">
        <label htmlFor="rename-venue" className="font-medium">
          Venue name
        </label>
        <input
          id="rename-venue"
          name="name"
          defaultValue={venueName}
          className={inputClass}
          {...errorProps("name", errors)}
        />
        <FieldError name="name" errors={errors} />
        <FormError state={state} />
        {state.status === "saved" && (
          <p role="status" className="text-sm text-emerald-700">
            Venue renamed.
          </p>
        )}
      </div>
      <button
        type="submit"
        disabled={pending}
        className="self-start rounded bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-60 sm:mt-6"
      >
        {pending ? "Saving…" : "Rename"}
      </button>
    </form>
  );
}

/**
 * Owner-only danger zone: delete the venue by typing its exact name. `action` is `deleteVenue`
 * bound to the venue; on success it opens the dashboard.
 */
export function DeleteVenueForm({
  action,
  venueName,
}: {
  action: AdminAction;
  venueName: string;
}): React.JSX.Element {
  const [state, formAction, pending] = useActionState(action, initialVenueAdminState);
  const errors = state.status === "invalid" ? state.fieldErrors : {};
  return (
    <form action={formAction} noValidate className="danger-zone flex flex-col gap-2">
      <p className="text-sm text-zinc-600">
        Deleting removes <strong>{venueName}</strong> from everyone&apos;s dashboard and closes its
        pages. Approved shifts and the audit log are kept. This can&apos;t be undone here.
      </p>
      <label htmlFor="confirm-venue-name" className="font-medium">
        Type the venue name to confirm
      </label>
      <input
        id="confirm-venue-name"
        name="confirmName"
        autoComplete="off"
        placeholder={venueName}
        className={inputClass}
        {...errorProps("confirmName", errors)}
      />
      <FieldError name="confirmName" errors={errors} />
      <FormError state={state} />
      <button type="submit" disabled={pending} className="btn-danger self-start">
        {pending ? "Deleting…" : "Delete venue"}
      </button>
    </form>
  );
}

/**
 * A one-button form for an owner action on a row (remove a member, revoke an invite) that asks
 * the browser to confirm first. `action` is the server action bound to the row by the page.
 */
export function ConfirmActionButton({
  action,
  label,
  accessibleName,
  confirmMessage,
}: {
  action: AdminAction;
  label: string;
  accessibleName: string;
  confirmMessage: string;
}): React.JSX.Element {
  const [state, formAction, pending] = useActionState(action, initialVenueAdminState);
  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(confirmMessage)) event.preventDefault();
      }}
      className="inline-flex flex-col gap-1"
    >
      <button
        type="submit"
        disabled={pending}
        aria-label={accessibleName}
        className="btn-danger-quiet"
      >
        {pending ? "…" : label}
      </button>
      <FormError state={state} />
    </form>
  );
}
