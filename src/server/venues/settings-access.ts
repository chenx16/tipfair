import { ForbiddenError, NotSignedInError } from "../auth/role-guard";
import type { SettingsFormState } from "./settings-form-state";

/**
 * The state for a settings action whose requireRole check failed: a generic message the form
 * can show (signed out, wrong role or another venue read the same). Rethrows anything else.
 */
export function settingsAccessError(error: unknown): SettingsFormState {
  if (error instanceof NotSignedInError) return refusal("Sign in to change settings");
  if (error instanceof ForbiddenError) return refusal("You can't change this venue's settings");
  throw error;
}

function refusal(formError: string): SettingsFormState {
  return { status: "invalid", fieldErrors: {}, formError };
}
