export interface CurrentUser {
  id: string;
  name: string | null;
  email: string | null;
}

/** For protected pages: returns the signed-in user, or redirects to the sign-in page (/). */
export async function requireUser(): Promise<CurrentUser> {
  throw new Error("not implemented");
}
