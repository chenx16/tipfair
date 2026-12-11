import { describe, expect, it } from "vitest";
import { INVITE_PROBLEM_MESSAGES, checkInvite, type InviteCheckInput } from "./invite-rules";

const NOW = new Date("2026-12-11T12:00:00Z");
const VALID: InviteCheckInput = {
  invite: {
    email: "sam@example.com",
    expiresAt: new Date("2026-12-18T12:00:00Z"),
    acceptedAt: null,
  },
  userEmail: "sam@example.com",
  alreadyMember: false,
  now: NOW,
};

describe("checkInvite (#23 AC3)", () => {
  it("accepts an unused, unexpired invite for the invited email", () => {
    expect(checkInvite(VALID)).toBeNull();
  });

  it("matches the email case-insensitively", () => {
    expect(checkInvite({ ...VALID, userEmail: "Sam@Example.COM" })).toBeNull();
  });

  it("reports a missing invite", () => {
    expect(checkInvite({ ...VALID, invite: null })).toBe("not_found");
  });

  it("reports an invite that was already used", () => {
    expect(checkInvite({ ...VALID, invite: { ...VALID.invite!, acceptedAt: NOW } })).toBe("used");
  });

  it("reports an expired invite, including exactly at the expiry time", () => {
    expect(checkInvite({ ...VALID, invite: { ...VALID.invite!, expiresAt: NOW } })).toBe("expired");
  });

  it("reports a signed-in user whose email is not the invited one", () => {
    expect(checkInvite({ ...VALID, userEmail: "someone@example.com" })).toBe("wrong_email");
    expect(checkInvite({ ...VALID, userEmail: null })).toBe("wrong_email");
  });

  it("reports a user who is already a member of the venue", () => {
    expect(checkInvite({ ...VALID, alreadyMember: true })).toBe("already_member");
  });

  it("has a message for every problem", () => {
    for (const message of Object.values(INVITE_PROBLEM_MESSAGES)) {
      expect(message.length).toBeGreaterThan(10);
    }
  });
});
