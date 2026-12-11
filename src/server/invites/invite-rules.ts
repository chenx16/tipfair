/** Why an invite cannot be accepted. */
export type InviteProblem = "not_found" | "used" | "expired" | "wrong_email" | "already_member";

/** The invite fields the acceptance check needs. */
export interface InviteForCheck {
  email: string;
  expiresAt: Date;
  acceptedAt: Date | null;
}

export interface InviteCheckInput {
  invite: InviteForCheck | null;
  userEmail: string | null;
  alreadyMember: boolean;
  now: Date;
}

/** Messages shown to the invitee for each problem. */
export const INVITE_PROBLEM_MESSAGES: Record<InviteProblem, string> = {
  not_found: "This invite link is not valid. Ask the owner for a new one.",
  used: "This invite has already been used.",
  expired: "This invite has expired. Ask the owner for a new one.",
  wrong_email:
    "This invite was sent to a different email. Sign in with the invited Google account.",
  already_member: "You are already a member of this venue.",
};

/**
 * Returns why the signed-in user cannot accept this invite, or null if they can.
 * An invite is valid until (not at) expiresAt, works once, and only for the invited email.
 */
export function checkInvite({
  invite,
  userEmail,
  alreadyMember,
  now,
}: InviteCheckInput): InviteProblem | null {
  if (!invite) return "not_found";
  if (invite.acceptedAt) return "used";
  if (now.getTime() >= invite.expiresAt.getTime()) return "expired";
  if (!userEmail || userEmail.toLowerCase() !== invite.email.toLowerCase()) return "wrong_email";
  if (alreadyMember) return "already_member";
  return null;
}
