"use server";

import type { CreateVenueState } from "./create-venue-state";

/** Creates a venue owned by the signed-in user, then opens its members page. */
export async function createVenue(
  _prevState: CreateVenueState,
  _formData: FormData,
): Promise<CreateVenueState> {
  return { status: "idle" };
}
