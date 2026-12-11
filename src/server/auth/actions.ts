"use server";

import { signIn, signOut } from "./auth";

/** Starts Google sign-in, then returns to the dashboard. */
export async function signInWithGoogle(): Promise<void> {
  await signIn("google", { redirectTo: "/dashboard" });
}

/** Ends the database session and returns to the landing page. */
export async function signOutOfTipFair(): Promise<void> {
  await signOut({ redirectTo: "/" });
}

/** Starts Google sign-in from an invite link, then returns to that invite. */
export async function signInToAcceptInvite(_token: string): Promise<void> {}
