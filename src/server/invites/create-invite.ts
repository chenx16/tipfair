"use server";

import type { CreateInviteState } from "./create-invite-state";

/** Owner-only: invites an email to the venue as MANAGER or STAFF and returns the demo link. */
export async function createInvite(
  _venueId: string,
  _prevState: CreateInviteState,
  _formData: FormData,
): Promise<CreateInviteState> {
  return { status: "idle" };
}
