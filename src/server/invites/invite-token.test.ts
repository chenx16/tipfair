// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import {
  INVITE_TOKEN_PATTERN,
  generateInviteToken,
  hashInviteToken,
  inviteExpiresAt,
} from "./invite-token";

describe("invite tokens (#23 AC2)", () => {
  it("generates 32 random bytes as a 43-character base64url token", () => {
    const token = generateInviteToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(token, "base64url")).toHaveLength(32);
    expect(INVITE_TOKEN_PATTERN.test(token)).toBe(true);
  });

  it("never generates the same token twice", () => {
    const tokens = new Set(Array.from({ length: 50 }, generateInviteToken));
    expect(tokens.size).toBe(50);
  });

  it("hashes a token with SHA-256, deterministically, and never returns the token", () => {
    const token = generateInviteToken();
    const hash = hashInviteToken(token);
    expect(hash).toBe(createHash("sha256").update(token).digest("hex"));
    expect(hashInviteToken(token)).toBe(hash);
    expect(hash).not.toContain(token);
  });

  it("rejects strings that are not invite tokens", () => {
    for (const bad of ["", "abc", "x".repeat(44), `${"a".repeat(42)}/`, "../../etc/passwd"]) {
      expect({ bad, ok: INVITE_TOKEN_PATTERN.test(bad) }).toEqual({ bad, ok: false });
    }
  });

  it("expires invites 7 days after they are created", () => {
    const now = new Date("2026-12-11T12:00:00Z");
    expect(inviteExpiresAt(now)).toEqual(new Date("2026-12-18T12:00:00Z"));
  });
});
