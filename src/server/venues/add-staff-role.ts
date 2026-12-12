"use server";

import { requireRole } from "../auth/require-role";
import type { SettingsFormState } from "./settings-form-state";

/** Owner-only: adds a job role with points to the venue. Stub: #26 AC2 (red). */
export async function addStaffRole(
  venueId: string,
  _prevState: SettingsFormState,
  _formData: FormData,
): Promise<SettingsFormState> {
  await requireRole(venueId, ["OWNER"]);
  return { status: "idle" };
}
