"use server";

import { requireRole } from "../auth/require-role";
import type { SettingsFormState } from "./settings-form-state";

/** Owner-only: renames a job role or changes its points. Stub: #26 AC2 (red). */
export async function updateStaffRole(
  venueId: string,
  _staffRoleId: string,
  _prevState: SettingsFormState,
  _formData: FormData,
): Promise<SettingsFormState> {
  await requireRole(venueId, ["OWNER"]);
  return { status: "idle" };
}
