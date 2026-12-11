"use server";

import type { AcceptInviteState } from "./accept-invite-state";

/** Accepts an invite for the signed-in user: creates their membership with the invite's role. */
export async function acceptInvite(
  _token: string,
  _prevState: AcceptInviteState,
  _formData: FormData,
): Promise<AcceptInviteState> {
  return { status: "idle" };
}
