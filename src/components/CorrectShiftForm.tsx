"use client";

import { useActionState, useState } from "react";
import { centsToAmount } from "@/lib/money/money";
import {
  initialCorrectionPreviewState,
  type CorrectionPreviewState,
} from "@/server/shifts/correction-state";
import { previewShiftCorrection } from "@/server/shifts/preview-shift-correction";
import type { SavedShift } from "@/server/shifts/shift-correction";
import { SaveCorrectionForm } from "./SaveCorrectionForm";
import { ShiftPreviewTable } from "./ShiftPreviewTable";

const inputClass =
  "w-full rounded border border-zinc-300 bg-transparent px-2 py-1 aria-[invalid=true]:border-red-600 dark:border-zinc-700";

interface CorrectShiftFormProps {
  venueId: string;
  /** The approved shift, loaded on the server (names, saved hours and points). */
  shift: SavedShift;
}

/**
 * Manager form: edit an approved shift's total or hours, preview the recalculated split, then
 * save it with a reason (#31). Staff cannot be added or removed; set hours to 0 instead.
 */
export function CorrectShiftForm({ venueId, shift }: CorrectShiftFormProps): React.JSX.Element {
  const [state, formAction, pending] = useActionState(
    previewShiftCorrection,
    initialCorrectionPreviewState,
  );
  const [syncedState, setSyncedState] = useState<CorrectionPreviewState>(state);
  const [previewCount, setPreviewCount] = useState(0);
  if (state !== syncedState) {
    setSyncedState(state);
    setPreviewCount((count) => count + 1);
  }

  const values = state.status === "idle" ? undefined : state.values;
  const errors = state.status === "invalid" ? state.fieldErrors : {};
  const hoursOf = (i: number): string =>
    values?.entries[i]?.hours ?? String(shift.entries[i].hours);

  return (
    <div className="flex flex-col gap-8">
      <form action={formAction} noValidate className="flex flex-col gap-6">
        <input type="hidden" name="venueId" value={venueId} />
        <input type="hidden" name="shiftId" value={shift.id} />
        <div className="flex max-w-xs flex-col gap-1">
          <label htmlFor="total" className="font-medium">
            Total tips ($)
          </label>
          <input
            id="total"
            name="total"
            inputMode="decimal"
            defaultValue={values?.total ?? centsToAmount(shift.totalCents)}
            className={inputClass}
            {...errorProps("total", errors)}
          />
          <FieldError name="total" errors={errors} />
        </div>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 font-medium">Hours</legend>
          {shift.entries.map((entry, i) => {
            const field = `entries.${i}.hours`;
            return (
              <div key={entry.membershipId} className="grid grid-cols-2 items-start gap-2">
                <input
                  type="hidden"
                  name={`entries.${i}.membershipId`}
                  value={entry.membershipId}
                />
                <span className="pt-1">{entry.name}</span>
                <div>
                  <input
                    id={field}
                    name={field}
                    aria-label={`${entry.name} hours`}
                    inputMode="decimal"
                    defaultValue={hoursOf(i)}
                    className={inputClass}
                    {...errorProps(field, errors)}
                  />
                  <FieldError name={field} errors={errors} />
                </div>
              </div>
            );
          })}
        </fieldset>

        <button
          type="submit"
          disabled={pending}
          className="self-start rounded bg-foreground px-4 py-2 font-medium text-background disabled:opacity-60"
        >
          {pending ? "Calculating…" : "Preview correction"}
        </button>
      </form>

      {state.status === "invalid" && state.formError && (
        <p
          role="alert"
          className="rounded border border-red-600 bg-red-50 p-3 text-red-800 dark:bg-red-950 dark:text-red-200"
        >
          {state.formError}
        </p>
      )}

      {state.status === "ok" && (
        <>
          <ShiftPreviewTable rows={state.rows} />
          {/* A new preview gets a fresh save form (keyed), so old results never linger. */}
          <SaveCorrectionForm
            key={previewCount}
            values={state.values}
            preview={state.preview}
            version={state.version}
          />
        </>
      )}
    </div>
  );
}

function errorId(name: string): string {
  return `${name.replaceAll(".", "-")}-error`;
}

function errorProps(name: string, errors: Record<string, string>) {
  return name in errors ? { "aria-invalid": true, "aria-describedby": errorId(name) } : {};
}

function FieldError({
  name,
  errors,
}: {
  name: string;
  errors: Record<string, string>;
}): React.JSX.Element | null {
  const message = errors[name];
  if (!message) return null;
  return (
    <p id={errorId(name)} className="mt-1 text-sm text-red-700 dark:text-red-400">
      {message}
    </p>
  );
}
