"use server";

import { INVITE_TOKEN_PATTERN } from "../invites/invite-token";
import { signIn, signOut } from "./auth";

/** Starts Google sign-in, then returns to the dashboard. */
export async function signInWithGoogle(): Promise<void> {
  await signIn("google", { redirectTo: "/dashboard" });
}

/** Ends the database session and returns to the landing page. */
export async function signOutOfTipFair(): Promise<void> {
  await signOut({ redirectTo: "/" });
}

/**
 * Starts Google sign-in from an invite link, then returns to that invite. The token comes from
 * the client, so only a well-formed token becomes a redirect path (no open redirect).
 */
export async function signInToAcceptInvite(token: string): Promise<void> {
  const redirectTo = INVITE_TOKEN_PATTERN.test(token) ? `/invites/${token}` : "/dashboard";
  await signIn("google", { redirectTo });
}
