import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "./auth";

export interface CurrentUser {
  id: string;
  name: string | null;
  email: string | null;
}

/**
 * For protected pages and data functions: returns the signed-in user, or redirects to the
 * sign-in page (/). Cached per request, so several callers share one session lookup.
 * `connection()` marks the render as request-time first: Auth.js uses crypto before it reads
 * the cookie, which Cache Components rejects during prerendering.
 */
export const requireUser = cache(async (): Promise<CurrentUser> => {
  await connection();
  const session = await auth();
  const user = session?.user;
  if (!user?.id) redirect("/");
  return { id: user.id, name: user.name ?? null, email: user.email ?? null };
});
