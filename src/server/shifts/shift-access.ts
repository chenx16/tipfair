import { NotSignedInError } from "../auth/role-guard";

/** Who may preview and approve a venue's shifts. An exact list: see requireRole. */
export const SHIFT_MANAGER_ROLES = ["OWNER", "MANAGER"] as const;

/**
 * A generic message for a refused shift action. Fails closed: any guard failure other than
 * "not signed in" reads as "no access", without saying whether the venue exists.
 */
export function accessErrorMessage(error: unknown): string {
  return error instanceof NotSignedInError
    ? "Sign in to manage shifts"
    : "You can't manage shifts for this venue";
}
