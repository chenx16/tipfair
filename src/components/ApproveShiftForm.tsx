"use client";

import { Fragment, useActionState } from "react";
import type { PoolingRuleType } from "@/lib/split/pooling-rule";
import type { ShiftFormValues } from "@/lib/validation/shift-preview-schema";
import { approveShift } from "@/server/shifts/approve-shift";
import { initialApproveState } from "@/server/shifts/approve-state";

interface ApproveShiftFormProps {
  /** The values that were previewed; approving sends exactly these. */
  values: ShiftFormValues;
  /** The pooling rule the preview used; the server refuses to approve if it has changed. */
  ruleType: PoolingRuleType;
  /** The previewed split's fingerprint; the server refuses to approve if its split differs. */
  preview: string;
  /** The preview's approval key; a replayed approve with it saves nothing (#46). */
  approvalKey: string;
}

/** Approves the previewed shift. The server recomputes and saves the split. */
export function ApproveShiftForm({
  values,
  ruleType,
  preview,
  approvalKey,
}: ApproveShiftFormProps): React.JSX.Element {
  const [state, formAction, pending] = useActionState(approveShift, initialApproveState);

  if (state.status === "approved") {
    return (
      <p
        role="status"
        className="rounded border border-green-700 bg-green-50 p-3 text-green-900 dark:bg-green-950 dark:text-green-100"
      >
        {state.alreadyApproved
          ? "This shift was already approved. Staff can see their shares."
          : "Shift approved. Staff can now see their shares."}
      </p>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="venueId" value={values.venueId} />
      <input type="hidden" name="date" value={values.date} />
      <input type="hidden" name="total" value={values.total} />
      <input type="hidden" name="ruleType" value={ruleType} />
      <input type="hidden" name="preview" value={preview} />
      <input type="hidden" name="approvalKey" value={approvalKey} />
      {values.entries.map((entry, i) => (
        <Fragment key={i}>
          <input type="hidden" name={`entries.${i}.membershipId`} value={entry.membershipId} />
          <input type="hidden" name={`entries.${i}.hours`} value={entry.hours} />
        </Fragment>
      ))}
      {state.status === "error" && (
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
        {pending ? "Approving…" : "Approve split"}
      </button>
    </form>
  );
}
