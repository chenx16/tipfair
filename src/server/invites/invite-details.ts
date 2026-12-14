import type { MembershipRole } from "../generated/prisma/enums";
import { requireUser, type CurrentUser } from "../auth/current-user";
import { getPrisma } from "../prisma";
import { checkInvite, type InviteProblem } from "./invite-rules";
import { INVITE_TOKEN_PATTERN, hashInviteToken } from "./invite-token";

/** What the invite page shows before the invitee clicks Accept. */
export type InviteDetails =
  | { status: "ok"; venueName: string; role: MembershipRole; email: string }
  | { status: "problem"; problem: InviteProblem };

export interface AcceptableInvite {
  id: string;
  venueId: string;
  venueName: string;
  email: string;
  role: MembershipRole;
  staffRoleId: string | null;
  /** Set when the user was a member, was removed, and now rejoins (reactivated, not re-created). */
  removedMembershipId: string | null;
}

export type InviteLookup =
  { status: "ok"; invite: AcceptableInvite } | { status: "problem"; problem: InviteProblem };

/**
 * Finds the invite for a token (by its hash) and checks the given user may accept it.
 * Callers must pass the user from requireUser(); the token comes from the URL.
 */
export async function lookupInvite(
  token: string,
  user: CurrentUser,
  now: Date,
): Promise<InviteLookup> {
  if (!INVITE_TOKEN_PATTERN.test(token)) return { status: "problem", problem: "not_found" };

  const prisma = getPrisma();
  const invite = await prisma.invite.findUnique({
    where: { tokenHash: hashInviteToken(token) },
    select: {
      id: true,
      venueId: true,
      email: true,
      role: true,
      staffRoleId: true,
      expiresAt: true,
      acceptedAt: true,
      venue: { select: { name: true, archivedAt: true } },
    },
  });
  const membership = invite
    ? await prisma.membership.findUnique({
        where: { userId_venueId: { userId: user.id, venueId: invite.venueId } },
        select: { id: true, removedAt: true },
      })
    : null;

  const problem = checkInvite({
    invite,
    userEmail: user.email,
    alreadyMember: membership !== null && membership.removedAt === null,
    now,
  });
  if (problem || !invite) return { status: "problem", problem: problem ?? "not_found" };
  // A deleted venue's invites stop working.
  if (invite.venue.archivedAt) return { status: "problem", problem: "not_found" };

  return {
    status: "ok",
    invite: {
      id: invite.id,
      venueId: invite.venueId,
      venueName: invite.venue.name,
      email: invite.email,
      role: invite.role,
      staffRoleId: invite.staffRoleId ?? null,
      removedMembershipId: membership?.removedAt ? membership.id : null,
    },
  };
}

/** Looks up an invite by its token for the signed-in user (redirects to / when signed out). */
export async function getInviteDetails(token: string): Promise<InviteDetails> {
  const user = await requireUser();
  const result = await lookupInvite(token, user, new Date());
  if (result.status === "problem") return result;
  const { venueName, role, email } = result.invite;
  return { status: "ok", venueName, role, email };
}
