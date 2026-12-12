"use client";

import { Fragment, useActionState } from "react";
import type { CorrectionFormValues } from "@/lib/validation/shift-correction-schema";
import { initialCorrectionSaveState } from "@/server/shifts/correction-state";
import { saveShiftCorrection } from "@/server/shifts/save-shift-correction";

interface SaveCorrectionFormProps {
  /** The values that were previewed; saving sends exactly these. */
  values: CorrectionFormValues;
  /** The previewed split's fingerprint; the server refuses to save if its split differs. */
  preview: string;
  /** The shift version previewed; the server refuses to save if the shift changed since. */
  version: string;
}

/** Saves a previewed correction with a reason. The server recomputes the split and audits it. */
export function SaveCorrectionForm({
  values,
  preview,
  version,
}: SaveCorrectionFormProps): React.JSX.Element {
  const [state, formAction, pending] = useActionState(
    saveShiftCorrection,
    initialCorrectionSaveState,
  );

  if (state.status === "saved") {
    return (
      <p
        role="status"
        className="rounded border border-green-700 bg-green-50 p-3 text-green-900 dark:bg-green-950 dark:text-green-100"
      >
        Correction saved. Staff now see the new shares.
      </p>
    );
  }

  const reasonError = state.status === "error" ? state.fieldErrors?.reason : undefined;

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="venueId" value={values.venueId} />
      <input type="hidden" name="shiftId" value={values.shiftId} />
      <input type="hidden" name="total" value={values.total} />
      <input type="hidden" name="preview" value={preview} />
      <input type="hidden" name="version" value={version} />
      {values.entries.map((entry, i) => (
        <Fragment key={entry.membershipId}>
          <input type="hidden" name={`entries.${i}.membershipId`} value={entry.membershipId} />
          <input type="hidden" name={`entries.${i}.hours`} value={entry.hours} />
        </Fragment>
      ))}
      <label htmlFor="reason" className="font-medium">
        Reason for the correction
      </label>
      <textarea
        id="reason"
        name="reason"
        rows={2}
        maxLength={500}
        className="w-full rounded border border-zinc-300 bg-transparent px-2 py-1 aria-[invalid=true]:border-red-600 dark:border-zinc-700"
        aria-invalid={reasonError ? true : undefined}
        aria-describedby={reasonError ? "reason-error" : undefined}
      />
      {reasonError && (
        <p id="reason-error" className="text-sm text-red-700 dark:text-red-400">
          {reasonError}
        </p>
      )}
      {state.status === "error" && !reasonError && (
        <p
          role="alert"
          className="rounded border border-red-600 bg-red-50 p-3 text-red-800 dark:bg-red-950 dark:text-red-200"
        >
          {state.message}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="self-start rounded bg-green-700 px-4 py-2 font-medium text-white disabled:opacity-60"
      >
        {pending ? "Saving…" : "Save correction"}
      </button>
    </form>
  );
}
