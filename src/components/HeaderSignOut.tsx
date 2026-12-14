import { getSignedInUser, type CurrentUser } from "@/server/auth/current-user";
import { SignOutButton } from "./SignOutButton";

/**
 * The site header's Sign out button (#105): shown only to a signed-in user. It reads the session,
 * so the layout renders it inside a Suspense boundary (Cache Components).
 *
 * The header is on every page, public ones included, so a failed session lookup (Auth.js or the
 * database down, a malformed cookie) hides the button instead of breaking the page. It only
 * decides what the header shows; protected pages still fail closed through requireUser().
 */
export async function HeaderSignOut(): Promise<React.JSX.Element | null> {
  let user: CurrentUser | null;
  try {
    user = await getSignedInUser();
  } catch (error) {
    console.error("Header: session lookup failed", error instanceof Error ? error.name : "unknown");
    return null;
  }
  return user ? <SignOutButton variant="header" /> : null;
}
