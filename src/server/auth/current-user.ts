import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";

export interface CurrentUser {
  id: string;
  name: string | null;
  email: string | null;
}

/** Auth.js session cookie names over HTTP (dev) and HTTPS (Vercel). */
const SESSION_COOKIES = ["authjs.session-token", "__Secure-authjs.session-token"];

/**
 * Whether the request carries an Auth.js session cookie, for pages that show a sign-in prompt
 * instead of redirecting (e.g. an invite link). It proves nothing: call requireUser() for data.
 */
export async function hasSessionCookie(): Promise<boolean> {
  const jar = await cookies();
  return SESSION_COOKIES.some((name) => jar.has(name));
}

/**
 * The signed-in user, or null: for UI that only changes with the session (the header's Sign out,
 * #105). It never redirects. Use requireUser() for protected pages and data.
 */
export const getSignedInUser = cache(async (): Promise<CurrentUser | null> => {
  if (!(await hasSessionCookie())) return null;

  const session = await auth();
  const user = session?.user;
  if (!user?.id) return null;
  return { id: user.id, name: user.name ?? null, email: user.email ?? null };
});

/**
 * For protected pages and data functions: returns the signed-in user, or redirects to the
 * sign-in page (/). Cached per request, so several callers share one session lookup.
 *
 * With no session cookie there can be no session, so it redirects without calling Auth.js:
 * no DB query for anonymous visitors, and no error where AUTH_SECRET/DATABASE_URL are unset
 * (CI e2e). Reading cookies() also marks the render as request-time, which Cache Components
 * needs because Auth.js uses crypto before reading the cookie.
 */
export const requireUser = cache(async (): Promise<CurrentUser> => {
  const user = await getSignedInUser();
  if (!user) redirect("/");
  return user;
});
