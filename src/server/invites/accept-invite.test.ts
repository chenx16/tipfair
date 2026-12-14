// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { acceptInvite } from "./accept-invite";
import { initialAcceptInviteState } from "./accept-invite-state";
import { hashInviteToken } from "./invite-token";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  inviteFindUnique: vi.fn(),
  membershipFindUnique: vi.fn(),
  inviteUpdateMany: vi.fn(),
  membershipCreate: vi.fn(),
  membershipUpdate: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT ${path}`);
  }),
}));

vi.mock("../auth/current-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("../prisma", () => {
  const tx = {
    invite: { updateMany: mocks.inviteUpdateMany },
    membership: { create: mocks.membershipCreate, update: mocks.membershipUpdate },
  };
  return {
    getPrisma: () => ({
      invite: { findUnique: mocks.inviteFindUnique },
      membership: { findUnique: mocks.membershipFindUnique },
      $transaction: (fn: (t: typeof tx) => Promise<unknown>) => fn(tx),
    }),
  };
});

const TOKEN = "a".repeat(43);
const NOW = new Date("2026-12-11T12:00:00Z");
const USER = { id: "u-sam", name: "Sam", email: "sam@example.com" };
const INVITE = {
  id: "inv-1",
  venueId: "venue-a",
  email: "sam@example.com",
  role: "STAFF",
  staffRoleId: "sr-server",
  expiresAt: new Date("2026-12-18T12:00:00Z"),
  acceptedAt: null,
  venue: { name: "Corner Café" },
};

const accept = (token = TOKEN) => acceptInvite(token, initialAcceptInviteState, new FormData());

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: NOW });
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.requireUser.mockResolvedValue(USER);
  mocks.inviteFindUnique.mockResolvedValue(INVITE);
  mocks.membershipFindUnique.mockResolvedValue(null);
  mocks.inviteUpdateMany.mockResolvedValue({ count: 1 });
  mocks.membershipCreate.mockResolvedValue({ id: "m-new" });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("acceptInvite (#23 AC3)", () => {
  it("creates a membership with the invite's role and job role, then opens the dashboard", async () => {
    await expect(accept()).rejects.toThrow("NEXT_REDIRECT /dashboard");

    expect(mocks.inviteFindUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tokenHash: hashInviteToken(TOKEN) } }),
    );
    expect(mocks.membershipCreate).toHaveBeenCalledWith({
      data: { userId: "u-sam", venueId: "venue-a", role: "STAFF", staffRoleId: "sr-server" },
    });
  });

  it("claims the invite atomically so it can be used only once", async () => {
    await accept().catch(() => {});

    expect(mocks.inviteUpdateMany).toHaveBeenCalledWith({
      where: { id: "inv-1", acceptedAt: null, expiresAt: { gt: NOW } },
      data: { acceptedAt: NOW },
    });
  });

  it("creates no membership when another request used the invite first", async () => {
    mocks.inviteUpdateMany.mockResolvedValue({ count: 0 });

    await expect(accept()).resolves.toEqual({
      status: "error",
      message: "This invite has already been used.",
    });
    expect(mocks.membershipCreate).not.toHaveBeenCalled();
  });

  it("rejects an invite for a different email", async () => {
    mocks.requireUser.mockResolvedValue({ ...USER, email: "eve@example.com" });

    const state = await accept();

    expect(state).toMatchObject({ status: "error" });
    expect(state).toEqual({
      status: "error",
      message: expect.stringContaining("different email"),
    });
    expect(mocks.inviteUpdateMany).not.toHaveBeenCalled();
    expect(mocks.membershipCreate).not.toHaveBeenCalled();
  });

  it("rejects an expired invite", async () => {
    mocks.inviteFindUnique.mockResolvedValue({ ...INVITE, expiresAt: NOW });

    await expect(accept()).resolves.toMatchObject({
      status: "error",
      message: expect.stringContaining("expired"),
    });
    expect(mocks.membershipCreate).not.toHaveBeenCalled();
  });

  it("rejects a user who is already a member", async () => {
    mocks.membershipFindUnique.mockResolvedValue({ id: "m-old", removedAt: null });

    await expect(accept()).resolves.toMatchObject({ status: "error" });
    expect(mocks.membershipFindUnique).toHaveBeenCalledWith({
      where: { userId_venueId: { userId: "u-sam", venueId: "venue-a" } },
      select: { id: true, removedAt: true },
    });
    expect(mocks.membershipCreate).not.toHaveBeenCalled();
  });

  it("lets a removed member rejoin: reactivates their membership with the invite's role", async () => {
    mocks.membershipFindUnique.mockResolvedValue({
      id: "m-old",
      removedAt: new Date("2026-12-10T12:00:00Z"),
    });

    await expect(accept()).rejects.toThrow("NEXT_REDIRECT /dashboard");

    expect(mocks.membershipUpdate).toHaveBeenCalledWith({
      where: { id: "m-old" },
      data: { role: "STAFF", staffRoleId: "sr-server", removedAt: null },
    });
    expect(mocks.membershipCreate).not.toHaveBeenCalled();
  });

  it("does not look up a malformed token", async () => {
    await expect(accept("../../etc")).resolves.toMatchObject({ status: "error" });
    expect(mocks.inviteFindUnique).not.toHaveBeenCalled();
  });

  it("writes nothing for a signed-out user (requireUser redirects)", async () => {
    mocks.requireUser.mockRejectedValue(new Error("NEXT_REDIRECT /"));

    await expect(accept()).rejects.toThrow("NEXT_REDIRECT /");
    expect(mocks.inviteFindUnique).not.toHaveBeenCalled();
    expect(mocks.membershipCreate).not.toHaveBeenCalled();
  });

  it("returns a generic error when the database write fails", async () => {
    mocks.membershipCreate.mockRejectedValue(new Error("db down"));

    await expect(accept()).resolves.toEqual({
      status: "error",
      message: "Could not accept the invite. Please try again.",
    });
  });
});
