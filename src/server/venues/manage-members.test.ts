// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "../auth/role-guard";
import { removeMember, revokeInvite } from "./manage-members";
import { initialVenueAdminState } from "./venue-admin-state";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  membershipFindFirst: vi.fn(),
  membershipUpdate: vi.fn(),
  inviteFindFirst: vi.fn(),
  inviteDeleteMany: vi.fn(),
  auditLogCreate: vi.fn(),
  lockVenue: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("../auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("../prisma", () => {
  const tx = {
    $queryRaw: mocks.lockVenue,
    membership: { findFirst: mocks.membershipFindFirst, update: mocks.membershipUpdate },
    invite: { findFirst: mocks.inviteFindFirst, deleteMany: mocks.inviteDeleteMany },
    auditLog: { create: mocks.auditLogCreate },
  };
  return {
    getPrisma: () => ({ $transaction: (fn: (t: typeof tx) => Promise<unknown>) => fn(tx) }),
  };
});

const NOW = new Date("2026-12-14T10:00:00Z");
const OWNER = { id: "m-owner", userId: "u-owner", venueId: "venue-a", role: "OWNER" };
const SAM = { id: "m-sam", role: "STAFF", staffRoleId: "sr-server" };
const INVITE = { id: "inv-1", email: "new@example.com", role: "STAFF" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: NOW });
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.requireRole.mockResolvedValue(OWNER);
  mocks.membershipFindFirst.mockResolvedValue(SAM);
  mocks.membershipUpdate.mockResolvedValue({});
  mocks.inviteFindFirst.mockResolvedValue(INVITE);
  mocks.inviteDeleteMany.mockResolvedValue({ count: 1 });
  mocks.auditLogCreate.mockResolvedValue({});
});

afterEach(() => {
  vi.useRealTimers();
});

describe("removeMember", () => {
  const remove = (membershipId: string) =>
    removeMember("venue-a", membershipId, initialVenueAdminState, new FormData());

  it("lets the OWNER remove a member of this venue (soft: past shifts keep the row), audited", async () => {
    await expect(remove("m-sam")).resolves.toEqual({ status: "saved" });

    expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER"]);
    expect(mocks.lockVenue).toHaveBeenCalled();
    expect(mocks.membershipFindFirst).toHaveBeenCalledWith({
      where: { id: "m-sam", venueId: "venue-a", removedAt: null },
      select: { id: true, role: true, staffRoleId: true },
    });
    expect(mocks.membershipUpdate).toHaveBeenCalledWith({
      where: { id: "m-sam" },
      data: { removedAt: NOW },
    });
    expect(mocks.auditLogCreate).toHaveBeenCalledWith({
      data: {
        venueId: "venue-a",
        actorId: "u-owner",
        action: "membership.removed",
        entityType: "Membership",
        entityId: "m-sam",
        before: { role: "STAFF", staffRoleId: "sr-server" },
        after: { removedAt: NOW.toISOString() },
      },
    });
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("never removes the OWNER", async () => {
    mocks.membershipFindFirst.mockResolvedValue({
      id: "m-owner",
      role: "OWNER",
      staffRoleId: null,
    });

    await expect(remove("m-owner")).resolves.toMatchObject({
      status: "invalid",
      formError: "The owner cannot be removed.",
    });
    expect(mocks.membershipUpdate).not.toHaveBeenCalled();
  });

  it("finds nothing for a member of another venue or an already removed one (IDOR)", async () => {
    mocks.membershipFindFirst.mockResolvedValue(null);

    await expect(remove("m-in-venue-b")).resolves.toMatchObject({ formError: "Member not found." });
    expect(mocks.membershipUpdate).not.toHaveBeenCalled();
  });

  it("refuses a malformed id without a lookup", async () => {
    await expect(remove("../x")).resolves.toMatchObject({ formError: "Member not found." });
    expect(mocks.membershipFindFirst).not.toHaveBeenCalled();
  });

  it("rejects a MANAGER or STAFF", async () => {
    mocks.requireRole.mockRejectedValue(new ForbiddenError());

    await expect(remove("m-sam")).rejects.toThrow(ForbiddenError);
    expect(mocks.membershipUpdate).not.toHaveBeenCalled();
  });
});

describe("revokeInvite", () => {
  const revoke = (inviteId: string) =>
    revokeInvite("venue-a", inviteId, initialVenueAdminState, new FormData());

  it("lets the OWNER cancel an unused invite of this venue, audited", async () => {
    await expect(revoke("inv-1")).resolves.toEqual({ status: "saved" });

    expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER"]);
    expect(mocks.inviteFindFirst).toHaveBeenCalledWith({
      where: { id: "inv-1", venueId: "venue-a", acceptedAt: null },
      select: { id: true, email: true, role: true },
    });
    expect(mocks.inviteDeleteMany).toHaveBeenCalledWith({
      where: { id: "inv-1", venueId: "venue-a", acceptedAt: null },
    });
    expect(mocks.auditLogCreate).toHaveBeenCalledWith({
      data: {
        venueId: "venue-a",
        actorId: "u-owner",
        action: "invite.revoked",
        entityType: "Invite",
        entityId: "inv-1",
        before: { email: "new@example.com", role: "STAFF" },
        after: { revokedAt: NOW.toISOString() },
      },
    });
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("finds nothing for another venue's invite or one already accepted", async () => {
    mocks.inviteFindFirst.mockResolvedValue(null);

    await expect(revoke("inv-b")).resolves.toMatchObject({ formError: "Invite not found." });
    expect(mocks.inviteDeleteMany).not.toHaveBeenCalled();
  });

  it("rejects anyone but the OWNER", async () => {
    mocks.requireRole.mockRejectedValue(new ForbiddenError());

    await expect(revoke("inv-1")).rejects.toThrow(ForbiddenError);
    expect(mocks.inviteDeleteMany).not.toHaveBeenCalled();
  });
});
