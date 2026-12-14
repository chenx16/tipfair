/** State returned by the venue admin actions (rename, delete, remove member, revoke invite). */
export type VenueAdminState =
  | { status: "idle" }
  | { status: "saved" }
  | { status: "invalid"; fieldErrors: Record<string, string>; formError?: string };

export const initialVenueAdminState: VenueAdminState = { status: "idle" };
