"use server";

import {
  formDataToShiftInput,
  shiftPreviewSchema,
  toFieldErrors,
} from "@/lib/validation/shift-preview-schema";
import { requireRole } from "./auth/require-role";
import type { PreviewState } from "./shift-preview-state";
import { accessErrorMessage, SHIFT_MANAGER_ROLES } from "./shifts/shift-access";
import { listShiftRoster } from "./shifts/shift-roster";
import { computeShiftSplit, splitErrorMessage } from "./shifts/shift-split";

/**
 * Previews a shift's split for the manager. Persists nothing.
 * OWNER or MANAGER of the submitted venue only; names and points come from the venue's roster.
 */
export async function previewShiftSplit(
  _prevState: PreviewState,
  formData: FormData,
): Promise<PreviewState> {
  const values = formDataToShiftInput(formData);

  let venueId: string;
  try {
    venueId = (await requireRole(values.venueId, SHIFT_MANAGER_ROLES)).venueId;
  } catch (error) {
    return { status: "invalid", values, fieldErrors: {}, formError: accessErrorMessage(error) };
  }

  const parsed = shiftPreviewSchema.safeParse(values);
  if (!parsed.success) {
    return { status: "invalid", values, fieldErrors: toFieldErrors(parsed.error) };
  }

  const roster = await listShiftRoster(venueId);
  try {
    const rows = computeShiftSplit(roster, parsed.data);
    return { status: "ok", values, totalCents: parsed.data.totalCents, rows };
  } catch (error) {
    return { status: "invalid", values, fieldErrors: {}, formError: splitErrorMessage(error) };
  }
}
