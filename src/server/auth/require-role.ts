import type { Membership } from "../generated/prisma/client";
import type { MembershipRole } from "../generated/prisma/enums";

/**
 * Server-side role guard for server actions, route handlers and data functions:
 * `await requireRole(venueId, ["MANAGER"])` returns the caller's Membership or throws
 * NotSignedInError / ForbiddenError. Call it first, before reading or writing venue data.
 */
export async function requireRole(
  _venueId: string,
  _roles: readonly MembershipRole[],
): Promise<Membership> {
  throw new Error("not implemented");
}
