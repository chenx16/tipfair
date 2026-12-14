"use server";

import { redirect } from "next/navigation";
import { requireUser } from "../auth/current-user";
import { getPrisma } from "../prisma";
import type { AcceptInviteState } from "./accept-invite-state";
import { lookupInvite, type AcceptableInvite } from "./invite-details";
import { INVITE_PROBLEM_MESSAGES } from "./invite-rules";

class InviteAlreadyUsedError extends Error {}

/**
 * Accepts an invite for the signed-in user: creates their membership with the role and job role
 * stored on the invite (never from the client), then opens the dashboard. Uses requireUser, not
 * requireRole: the caller is not a member of the venue yet. The token is bound by the page.
 */
export async function acceptInvite(
  token: string,
  // useActionState passes the previous state and the form data; the invite needs neither.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _prevState: AcceptInviteState,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _formData: FormData,
): Promise<AcceptInviteState> {
  const user = await requireUser();
  const now = new Date();

  const result = await lookupInvite(token, user, now);
  if (result.status === "problem") {
    return { status: "error", message: INVITE_PROBLEM_MESSAGES[result.problem] };
  }

  try {
    await claimInvite(result.invite, user.id, now);
  } catch (error) {
    if (error instanceof InviteAlreadyUsedError) {
      return { status: "error", message: INVITE_PROBLEM_MESSAGES.used };
    }
    console.error("acceptInvite failed", error);
    return { status: "error", message: "Could not accept the invite. Please try again." };
  }

  redirect("/dashboard");
}

/** Marks the invite used and creates the membership in one transaction (single use). */
async function claimInvite(invite: AcceptableInvite, userId: string, now: Date): Promise<void> {
  await getPrisma().$transaction(async (tx) => {
    const claimed = await tx.invite.updateMany({
      where: { id: invite.id, acceptedAt: null, expiresAt: { gt: now } },
      data: { acceptedAt: now },
    });
    if (claimed.count !== 1) throw new InviteAlreadyUsedError();

    if (invite.removedMembershipId) {
      // A removed member rejoins: reactivate the old row (past shifts point at it).
      await tx.membership.update({
        where: { id: invite.removedMembershipId },
        data: { role: invite.role, staffRoleId: invite.staffRoleId, removedAt: null },
      });
      return;
    }
    await tx.membership.create({
      data: { userId, venueId: invite.venueId, role: invite.role, staffRoleId: invite.staffRoleId },
    });
  });
}
