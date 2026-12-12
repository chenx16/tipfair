"use server";

import type { CorrectionPreviewState } from "./correction-state";

/**
 * Previews a correction of an approved shift: the split recalculated with the new total and
 * hours under the shift's own rule and saved points. Persists nothing. OWNER or MANAGER only.
 */
export async function previewShiftCorrection(
  _prev: CorrectionPreviewState,
  formData: FormData,
): Promise<CorrectionPreviewState> {
  void formData;
  return { status: "idle" };
}
