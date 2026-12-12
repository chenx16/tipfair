"use server";

import {
  correctionPreviewSchema,
  formDataToCorrectionInput,
} from "@/lib/validation/shift-correction-schema";
import { toFieldErrors } from "@/lib/validation/shift-preview-schema";
import { requireRole } from "../auth/require-role";
import { getPrisma } from "../prisma";
import type { CorrectionPreviewState } from "./correction-state";
import { readSavedShift } from "./saved-shift";
import { accessErrorMessage, SHIFT_MANAGER_ROLES } from "./shift-access";
import { assertNotOwnShift, recalculateShiftSplit } from "./shift-correction";
import { previewFingerprint, splitErrorMessage } from "./shift-split";

/**
 * Previews a correction of an approved shift: the split recalculated with the new total and
 * hours under the shift's own rule and saved points. Persists nothing. OWNER or MANAGER only;
 * the shift is loaded scoped to the caller's venue (IDOR).
 */
export async function previewShiftCorrection(
  _prev: CorrectionPreviewState,
  formData: FormData,
): Promise<CorrectionPreviewState> {
  const values = formDataToCorrectionInput(formData);

  let caller: { id: string; venueId: string };
  try {
    caller = await requireRole(values.venueId, SHIFT_MANAGER_ROLES);
  } catch (error) {
    return { status: "invalid", values, fieldErrors: {}, formError: accessErrorMessage(error) };
  }

  const parsed = correctionPreviewSchema.safeParse(values);
  if (!parsed.success) {
    return { status: "invalid", values, fieldErrors: toFieldErrors(parsed.error) };
  }

  const saved = await readSavedShift(getPrisma(), caller.venueId, parsed.data.shiftId);
  if (!saved) return { status: "invalid", values, fieldErrors: {}, formError: "Shift not found." };

  try {
    assertNotOwnShift(saved, caller.id);
    const { rows, setAside } = recalculateShiftSplit(saved, parsed.data);
    return {
      status: "ok",
      values,
      totalCents: parsed.data.totalCents,
      preview: previewFingerprint(rows, setAside),
      version: saved.version,
      rows,
    };
  } catch (error) {
    return { status: "invalid", values, fieldErrors: {}, formError: splitErrorMessage(error) };
  }
}
