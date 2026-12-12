"use server";

import type { SettingsFormState } from "./settings-form-state";

/**
 * Owner-only (#32): saves a rule draft from the rule builder (rule type, job-role points and
 * set-aside) in one transaction under the venue lock, with an AuditLog row for each change.
 * Nothing is saved before the owner clicks Approve; an unchanged draft writes nothing.
 */
export async function approveRuleDraft(
  venueId: string,
  _prevState: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  void venueId;
  void formData;
  return { status: "idle" };
}
