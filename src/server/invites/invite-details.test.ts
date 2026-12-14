// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getInviteDetails } from "./invite-details";
import { hashInviteToken } from "./invite-token";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  inviteFindUnique: vi.fn(),
  membershipFindUnique: vi.fn(),
}));

vi.mock("../auth/current-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("../prisma", () => ({
  getPrisma: () => ({
    invite: { findUnique: mocks.inviteFindUnique },
    membership: { findUnique: mocks.membershipFindUnique },
  }),
}));

const TOKEN = "b".repeat(43);
const NOW = new Date("2026-12-11T12:00:00Z");

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: NOW });
  mocks.requireUser.mockResolvedValue({ id: "u-sam", name: "Sam", email: "sam@example.com" });
  mocks.inviteFindUnique.mockResolvedValue({
    venueId: "venue-a",
    email: "sam@example.com",
    role: "STAFF",
    expiresAt: new Date("2026-12-18T12:00:00Z"),
    acceptedAt: null,
    venue: { name: "Corner Café" },
  });
  mocks.membershipFindUnique.mockResolvedValue(null);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("getInviteDetails (#23 AC3)", () => {
  it("shows the venue and role of a valid invite, looked up by token hash", async () => {
    await expect(getInviteDetails(TOKEN)).resolves.toEqual({
      status: "ok",
      venueName: "Corner Café",
      role: "STAFF",
      email: "sam@example.com",
    });
    expect(mocks.inviteFindUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tokenHash: hashInviteToken(TOKEN) } }),
    );
  });

  it("does not reveal the venue of an invite for someone else", async () => {
    mocks.requireUser.mockResolvedValue({ id: "u-eve", name: "Eve", email: "eve@example.com" });

    await expect(getInviteDetails(TOKEN)).resolves.toEqual({
      status: "problem",
      problem: "wrong_email",
    });
  });

  it("treats an invite to a deleted venue as not found", async () => {
    mocks.inviteFindUnique.mockResolvedValue({
      ...(await mocks.inviteFindUnique()),
      venue: { name: "Corner Café", archivedAt: new Date("2026-12-13T00:00:00Z") },
    });

    await expect(getInviteDetails(TOKEN)).resolves.toEqual({
      status: "problem",
      problem: "not_found",
    });
  });

  it("reports a malformed token without a lookup", async () => {
    await expect(getInviteDetails("nope")).resolves.toEqual({
      status: "problem",
      problem: "not_found",
    });
    expect(mocks.inviteFindUnique).not.toHaveBeenCalled();
  });

  it("does not query when signed out (requireUser redirects)", async () => {
    mocks.requireUser.mockRejectedValue(new Error("NEXT_REDIRECT /"));

    await expect(getInviteDetails(TOKEN)).rejects.toThrow("NEXT_REDIRECT /");
    expect(mocks.inviteFindUnique).not.toHaveBeenCalled();
  });
});
