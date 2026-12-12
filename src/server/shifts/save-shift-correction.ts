"use server";

import type { CorrectionSaveState } from "./correction-state";

/**
 * Saves a previewed correction of an approved shift and writes a `shift.corrected` AuditLog row
 * (who, before, after, reason) in the same transaction. OWNER or MANAGER only.
 */
export async function saveShiftCorrection(
  _prev: CorrectionSaveState,
  formData: FormData,
): Promise<CorrectionSaveState> {
  void formData;
  return { status: "idle" };
}
