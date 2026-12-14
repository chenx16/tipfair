// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, NotSignedInError } from "../auth/role-guard";
import { getVenueMembersPage } from "./venue-members";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  venueFindUnique: vi.fn(),
  inviteFindMany: vi.fn(),
}));

vi.mock("../auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("../prisma", () => ({
  getPrisma: () => ({
    venue: { findUnique: mocks.venueFindUnique },
    invite: { findMany: mocks.inviteFindMany },
  }),
}));

const NOW = new Date("2026-12-11T12:00:00Z");
const OWNER = { id: "m-owner", userId: "u-owner", venueId: "venue-a", role: "OWNER" };
const MANAGER = { id: "m-marco", userId: "u-marco", venueId: "venue-a", role: "MANAGER" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: NOW });
  mocks.requireRole.mockResolvedValue(OWNER);
  mocks.venueFindUnique.mockResolvedValue({
    name: "Corner Café",
    memberships: [
      {
        id: "m-owner",
        role: "OWNER",
        user: { name: "Olivia", email: "owner@example.com" },
        staffRole: null,
      },
      {
        id: "m-sam",
        role: "STAFF",
        user: { name: "Sam", email: "sam@example.com" },
        staffRole: { id: "sr-server", name: "Server" },
      },
    ],
    staffRoles: [{ id: "sr-server", name: "Server", points: { toString: () => "1" } }],
  });
  mocks.inviteFindMany.mockResolvedValue([
    {
      id: "inv-1",
      email: "new@example.com",
      role: "STAFF",
      expiresAt: new Date("2026-12-18T12:00:00Z"),
      staffRole: { name: "Server" },
    },
  ]);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("getVenueMembersPage (#23 AC5)", () => {
  it("asks requireRole for exactly OWNER or MANAGER in the given venue", async () => {
    await getVenueMembersPage("venue-a");
    expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER", "MANAGER"]);
  });

  it.each([
    ["a STAFF member", new ForbiddenError()],
    ["a member of another venue", new ForbiddenError()],
    ["a signed-out user", new NotSignedInError()],
  ])("shows %s 'forbidden' and reads no venue data", async (_who, error) => {
    mocks.requireRole.mockRejectedValue(error);

    await expect(getVenueMembersPage("venue-a")).resolves.toEqual({ status: "forbidden" });
    expect(mocks.venueFindUnique).not.toHaveBeenCalled();
    expect(mocks.inviteFindMany).not.toHaveBeenCalled();
  });

  it("gives the OWNER the members, job roles and pending invites of their venue", async () => {
    const page = await getVenueMembersPage("venue-a");

    expect(page).toEqual({
      status: "ok",
      data: {
        venueId: "venue-a",
        venueName: "Corner Café",
        viewerRole: "OWNER",
        members: [
          {
            membershipId: "m-owner",
            name: "Olivia",
            email: "owner@example.com",
            role: "OWNER",
            staffRole: null,
          },
          {
            membershipId: "m-sam",
            name: "Sam",
            email: "sam@example.com",
            role: "STAFF",
            staffRole: { id: "sr-server", name: "Server" },
          },
        ],
        staffRoles: [{ id: "sr-server", name: "Server", points: "1" }],
        pendingInvites: [
          {
            id: "inv-1",
            email: "new@example.com",
            role: "STAFF",
            staffRoleName: "Server",
            expiresAt: new Date("2026-12-18T12:00:00Z"),
          },
        ],
      },
    });
    expect(mocks.venueFindUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "venue-a" } }),
    );
  });

  it("lists only current members: removed members are left out", async () => {
    await getVenueMembersPage("venue-a");

    const query = mocks.venueFindUnique.mock.calls[0][0];
    expect(query.select.memberships.where).toEqual({ removedAt: null });
  });

  it("only lists unused, unexpired invites of this venue and never selects the token hash", async () => {
    await getVenueMembersPage("venue-a");

    const query = mocks.inviteFindMany.mock.calls[0][0];
    expect(query.where).toEqual({ venueId: "venue-a", acceptedAt: null, expiresAt: { gt: NOW } });
    expect(JSON.stringify(query.select)).not.toContain("tokenHash");
  });

  it("gives a MANAGER the member list but no invites", async () => {
    mocks.requireRole.mockResolvedValue(MANAGER);

    const page = await getVenueMembersPage("venue-a");

    expect(page).toMatchObject({
      status: "ok",
      data: { viewerRole: "MANAGER", pendingInvites: [] },
    });
    expect(mocks.inviteFindMany).not.toHaveBeenCalled();
  });
});
