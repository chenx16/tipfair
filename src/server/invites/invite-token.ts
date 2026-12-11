/** Invite links expire this many days after they are created. */
export const INVITE_TTL_DAYS = 7;

/** A token as generateInviteToken makes it: 32 random bytes in base64url (43 characters). */
export const INVITE_TOKEN_PATTERN = /^$/;

/** A new random invite token. Only its hash is stored; the owner sees the token once. */
export function generateInviteToken(): string {
  return "";
}

/** SHA-256 of a token (hex), the only form of it the database keeps. */
export function hashInviteToken(_token: string): string {
  return "";
}

/** When an invite created at `now` stops working. */
export function inviteExpiresAt(now: Date): Date {
  return now;
}
