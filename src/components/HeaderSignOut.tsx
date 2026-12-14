import { getSignedInUser } from "@/server/auth/current-user";
import { SignOutButton } from "./SignOutButton";

/**
 * The site header's Sign out button (#105): shown only to a signed-in user. It reads the session,
 * so the layout renders it inside a Suspense boundary (Cache Components).
 */
export async function HeaderSignOut(): Promise<React.JSX.Element | null> {
  const user = await getSignedInUser();
  return user ? <SignOutButton variant="header" /> : null;
}
