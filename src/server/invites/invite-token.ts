import { createHash, randomBytes } from "node:crypto";

/** Invite links expire this many days after they are created. */
export const INVITE_TTL_DAYS = 7;

const TOKEN_BYTES = 32;
const DAY_MS = 24 * 60 * 60 * 1000;

/** A token as generateInviteToken makes it: 32 random bytes in base64url (43 characters). */
export const INVITE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** A new random invite token. Only its hash is stored; the owner sees the token once. */
export function generateInviteToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

/** SHA-256 of a token (hex), the only form of it the database keeps. */
export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** When an invite created at `now` stops working. */
export function inviteExpiresAt(now: Date): Date {
  return new Date(now.getTime() + INVITE_TTL_DAYS * DAY_MS);
}
