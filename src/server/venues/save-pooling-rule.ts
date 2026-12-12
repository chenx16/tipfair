"use server";

import { requireRole } from "../auth/require-role";
import type { SettingsFormState } from "./settings-form-state";

/** Owner-only: saves the venue's pooling rule type. Stub: #26 AC1 (red). */
export async function savePoolingRule(
  venueId: string,
  _prevState: SettingsFormState,
  _formData: FormData,
): Promise<SettingsFormState> {
  await requireRole(venueId, ["OWNER"]);
  return { status: "idle" };
}
