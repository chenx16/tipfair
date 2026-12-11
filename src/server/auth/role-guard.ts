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

export function createRequireRole<M extends GuardMembership>(
  _deps: RoleGuardDeps<M>,
): RequireRole<M> {
  return async () => {
    throw new Error("not implemented");
  };
}
