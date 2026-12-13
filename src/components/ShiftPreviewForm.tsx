"use client";

import { useActionState, useState } from "react";
import { totalsByRole } from "@/lib/split/totals-by-role";
import type { ShiftRowValues } from "@/lib/validation/shift-preview-schema";
import { previewShiftSplit } from "@/server/preview-shift-split";
import { initialPreviewState, type PreviewState } from "@/server/shift-preview-state";
import type { RosterMember } from "@/server/shifts/shift-roster";
import { ApproveShiftForm } from "./ApproveShiftForm";
import { ExportCsvButton } from "./ExportCsvButton";
import { RoleTotalsTable } from "./RoleTotalsTable";
import { ShiftPreviewTable } from "./ShiftPreviewTable";

interface RowDraft extends ShiftRowValues {
  id: number;
}

let nextRowId = 0;

function draftRow(values: Partial<ShiftRowValues> = {}): RowDraft {
  nextRowId += 1;
  return { id: nextRowId, membershipId: "", hours: "", ...values };
}

const inputClass =
  "w-full rounded border border-zinc-300 bg-transparent px-2 py-1 aria-[invalid=true]:border-red-600 dark:border-zinc-700";

interface ShiftPreviewFormProps {
  venueId: string;
  /** The venue's STAFF members, loaded on the server. */
  roster: RosterMember[];
  /** YYYY-MM-DD, pre-filled into the date field. */
  defaultDate: string;
}

/** Manager form: pick the venue's staff, enter tips and hours, then preview the split. */
export function ShiftPreviewForm({
  venueId,
  roster,
  defaultDate,
}: ShiftPreviewFormProps): React.JSX.Element {
  const [state, formAction, pending] = useActionState(previewShiftSplit, initialPreviewState);
  const [rows, setRows] = useState<RowDraft[]>(() =>
    Array.from({ length: Math.min(2, roster.length) }, () => draftRow()),
  );
  const [syncedState, setSyncedState] = useState<PreviewState>(state);
  const [previewCount, setPreviewCount] = useState(0);

  // After each submission, rebuild rows from what was submitted so React's form reset
  // re-fills the inputs instead of clearing them.
  if (state !== syncedState) {
    setSyncedState(state);
    setPreviewCount((count) => count + 1);
    if (state.status !== "idle") {
      setRows(state.values.entries.map((values) => draftRow(values)));
    }
  }

  if (roster.length === 0) {
    return (
      <p className="text-zinc-600 dark:text-zinc-400">
        This venue has no staff members yet. Invite staff before entering a shift.
      </p>
    );
  }

  const values = state.status === "idle" ? undefined : state.values;
  const errors = state.status === "invalid" ? state.fieldErrors : {};

  return (
    <div className="flex flex-col gap-8">
      <form action={formAction} noValidate className="flex flex-col gap-6">
        <input type="hidden" name="venueId" value={venueId} />
        <div className="flex flex-wrap gap-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="date" className="font-medium">
              Shift date
            </label>
            <input
              id="date"
              name="date"
              type="date"
              defaultValue={values?.date ?? defaultDate}
              className={inputClass}
              {...errorProps("date", errors)}
            />
            <FieldError name="date" errors={errors} />
          </div>
          <div className="flex max-w-xs flex-col gap-1">
            <label htmlFor="total" className="font-medium">
              Total tips ($)
            </label>
            <input
              id="total"
              name="total"
              inputMode="decimal"
              placeholder="0.00"
              defaultValue={values?.total ?? ""}
              className={inputClass}
              {...errorProps("total", errors)}
            />
            <FieldError name="total" errors={errors} />
          </div>
        </div>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 font-medium">Staff on this shift</legend>
          {rows.map((row, i) => (
            <StaffRow
              key={row.id}
              index={i}
              row={row}
              roster={roster}
              errors={errors}
              onRemove={() => setRows((current) => current.filter((r) => r.id !== row.id))}
            />
          ))}
          <FieldError name="entries" errors={errors} />
          <button
            type="button"
            onClick={() => setRows((current) => [...current, draftRow()])}
            className="self-start rounded border border-zinc-300 px-3 py-1 text-sm dark:border-zinc-700"
          >
            Add staff
          </button>
        </fieldset>

        <button
          type="submit"
          disabled={pending}
          className="self-start rounded bg-foreground px-4 py-2 font-medium text-background disabled:opacity-60"
        >
          {pending ? "Calculating…" : "Preview split"}
        </button>
      </form>

      <ExportCsvButton rows={state.status === "ok" ? state.rows : null} />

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
          <ShiftPreviewTable rows={state.rows} setAside={state.setAside} />
          <RoleTotalsTable totals={totalsByRole(state.rows)} />
          {/* A new preview gets a fresh Approve form (keyed), so old results never linger. */}
          <ApproveShiftForm
            key={previewCount}
            values={state.values}
            ruleType={state.ruleType}
            preview={state.preview}
            approvalKey={state.approvalKey}
          />
        </>
      )}
    </div>
  );
}

interface StaffRowProps {
  index: number;
  row: RowDraft;
  roster: RosterMember[];
  errors: Record<string, string>;
  onRemove: () => void;
}

function StaffRow({ index, row, roster, errors, onRemove }: StaffRowProps): React.JSX.Element {
  const field = (name: keyof ShiftRowValues): string => `entries.${index}.${name}`;
  const label = `Staff ${index + 1}`;

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-[2fr_1fr_auto] sm:items-start">
      <div>
        <select
          aria-label={label}
          name={field("membershipId")}
          defaultValue={row.membershipId}
          className={inputClass}
          {...errorProps(field("membershipId"), errors)}
        >
          <option value="">Choose staff…</option>
          {roster.map((member) => (
            <option key={member.membershipId} value={member.membershipId}>
              {member.staffRoleName ? `${member.name} · ${member.staffRoleName}` : member.name}
            </option>
          ))}
        </select>
        <FieldError name={field("membershipId")} errors={errors} />
      </div>
      <div>
        <input
          aria-label={`${label} hours`}
          name={field("hours")}
          inputMode="decimal"
          placeholder="Hours"
          defaultValue={row.hours}
          className={inputClass}
          {...errorProps(field("hours"), errors)}
        />
        <FieldError name={field("hours")} errors={errors} />
      </div>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove staff ${index + 1}`}
        className="rounded px-2 py-1 text-sm text-zinc-600 hover:text-red-700 dark:text-zinc-400"
      >
        Remove
      </button>
    </div>
  );
}

function errorId(name: string): string {
  return `${name.replaceAll(".", "-")}-error`;
}

function errorProps(name: string, errors: Record<string, string>) {
  return name in errors ? { "aria-invalid": true, "aria-describedby": errorId(name) } : {};
}

interface FieldErrorProps {
  name: string;
  errors: Record<string, string>;
}

function FieldError({ name, errors }: FieldErrorProps): React.JSX.Element | null {
  const message = errors[name];
  if (!message) return null;
  return (
    <p id={errorId(name)} className="mt-1 text-sm text-red-700 dark:text-red-400">
      {message}
    </p>
  );
}
