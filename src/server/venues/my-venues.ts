import type { MembershipRole } from "../generated/prisma/enums";

export interface MyVenue {
  venueId: string;
  venueName: string;
  role: MembershipRole;
}

/** The signed-in user's venues and their role in each (redirects to / when signed out). */
export async function listMyVenues(): Promise<MyVenue[]> {
  throw new Error("not implemented");
}
