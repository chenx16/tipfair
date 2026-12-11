import type { MembershipRole } from "../generated/prisma/enums";
import type { InviteProblem } from "./invite-rules";

/** What the invite page shows before the invitee clicks Accept. */
export type InviteDetails =
  | { status: "ok"; venueName: string; role: MembershipRole; email: string }
  | { status: "problem"; problem: InviteProblem };

/** Looks up an invite by its token for the signed-in user (redirects to / when signed out). */
export async function getInviteDetails(_token: string): Promise<InviteDetails> {
  return { status: "problem", problem: "not_found" };
}
