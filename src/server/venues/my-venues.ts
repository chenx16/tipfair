import type { MembershipRole } from "../generated/prisma/enums";
import { requireUser } from "../auth/current-user";
import { getPrisma } from "../prisma";

export interface MyVenue {
  venueId: string;
  venueName: string;
  role: MembershipRole;
}

/** The signed-in user's venues and their role in each (redirects to / when signed out). */
export async function listMyVenues(): Promise<MyVenue[]> {
  const user = await requireUser();
  const memberships = await getPrisma().membership.findMany({
    where: { userId: user.id, removedAt: null, venue: { archivedAt: null } },
    select: { venueId: true, role: true, venue: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  });
  return memberships.map((m) => ({ venueId: m.venueId, venueName: m.venue.name, role: m.role }));
}
