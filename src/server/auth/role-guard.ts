import { z } from "zod";
import { MembershipRole } from "../generated/prisma/enums";

/** The fields of a Membership the guard needs. The real caller passes the Prisma row. */
export interface GuardMembership {
  role: MembershipRole;
}

export interface RoleGuardDeps<M extends GuardMembership> {
  /** The signed-in user's id, or null when there is no session. */
  getSessionUserId(): Promise<string | null>;
  /** The user's membership in that venue, or null if they are not a member. */
  findMembership(userId: string, venueId: string): Promise<M | null>;
}

export type RequireRole<M extends GuardMembership> = (
  venueId: string,
  roles: readonly MembershipRole[],
) => Promise<M>;

/** Thrown when there is no signed-in user. */
export class NotSignedInError extends Error {
  constructor() {
    super("Not signed in");
    this.name = "NotSignedInError";
  }
}

/** Thrown when the user is not a member of the venue with an allowed role. */
export class ForbiddenError extends Error {
  constructor() {
    super("Forbidden");
    this.name = "ForbiddenError";
  }
}

/**
 * venueId comes from the client (form data, params), so it is validated before any lookup.
 * Ids are cuids or short slugs like the seed's "demo-venue".
 */
const requireRoleInput = z.object({
  venueId: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/),
  roles: z.array(z.enum(MembershipRole)).min(1),
});

/**
 * Builds `requireRole(venueId, roles)`: resolves to the caller's membership in the venue when its
 * role is in `roles` (an exact list: OWNER does not imply MANAGER), and throws otherwise.
 */
export function createRequireRole<M extends GuardMembership>(
  deps: RoleGuardDeps<M>,
): RequireRole<M> {
  return async (venueId, roles) => {
    const userId = await deps.getSessionUserId();
    if (!userId) throw new NotSignedInError();

    const input = requireRoleInput.safeParse({ venueId, roles });
    if (!input.success) throw new ForbiddenError();

    const membership = await deps.findMembership(userId, input.data.venueId);
    if (!membership || !input.data.roles.includes(membership.role)) {
      throw new ForbiddenError();
    }
    return membership;
  };
}
