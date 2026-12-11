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
  not_found: "",
  used: "",
  expired: "",
  wrong_email: "",
  already_member: "",
};

/** Returns why the signed-in user cannot accept this invite, or null if they can. */
export function checkInvite(_input: InviteCheckInput): InviteProblem | null {
  return null;
}
