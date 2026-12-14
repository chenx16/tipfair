import type { Membership } from "../generated/prisma/client";
import { getPrisma } from "../prisma";
import { auth } from "./auth";
import { createRequireRole } from "./role-guard";

export { ForbiddenError, NotSignedInError } from "./role-guard";

/** The signed-in user's id from the Auth.js database session, or null. */
async function getSessionUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

/** The user's current membership in a venue that has not been deleted (removed members and
 * deleted venues get no access). */
function findMembership(userId: string, venueId: string): Promise<Membership | null> {
  return getPrisma().membership.findFirst({
    where: { userId, venueId, removedAt: null, venue: { archivedAt: null } },
  });
}

/**
 * Server-side role guard for server actions, route handlers and data functions:
 * `await requireRole(venueId, ["MANAGER"])` returns the caller's Membership or throws
 * NotSignedInError / ForbiddenError. Call it first, before reading or writing venue data.
 * The role list is exact: pass ["OWNER", "MANAGER"] if owners may also do it.
 */
export const requireRole = createRequireRole<Membership>({ getSessionUserId, findMembership });
