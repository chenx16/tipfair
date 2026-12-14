// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TIP_POOL_EXCLUSION_MESSAGE } from "@/lib/split/tip-pool-rule";
import { createInvite } from "./create-invite";
import { initialCreateInviteState } from "./create-invite-state";
import { hashInviteToken } from "./invite-token";
import { ForbiddenError, NotSignedInError } from "../auth/role-guard";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  staffRoleFindFirst: vi.fn(),
  membershipFindFirst: vi.fn(),
  inviteCreate: vi.fn(),
}));

vi.mock("../auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("../prisma", () => ({
  getPrisma: () => ({
    staffRole: { findFirst: mocks.staffRoleFindFirst },
    membership: { findFirst: mocks.membershipFindFirst },
    invite: { create: mocks.inviteCreate },
  }),
}));

const OWNER = { id: "m-owner", userId: "u-owner", venueId: "venue-a", role: "OWNER" };
const NOW = new Date("2026-12-11T12:00:00Z");

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

const STAFF_FORM = { email: "Sam@Example.com", role: "STAFF", staffRoleId: "sr-server" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: NOW });
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.requireRole.mockResolvedValue(OWNER);
  mocks.staffRoleFindFirst.mockResolvedValue({ id: "sr-server" });
  mocks.membershipFindFirst.mockResolvedValue(null);
  mocks.inviteCreate.mockResolvedValue({ id: "inv-1" });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("createInvite (#23 AC2)", () => {
  it("creates a STAFF invite and returns a one-time /invites/<token> link", async () => {
    const state = await createInvite("venue-a", initialCreateInviteState, form(STAFF_FORM));

    expect(state).toMatchObject({ status: "created", email: "sam@example.com", role: "STAFF" });
    if (state.status !== "created") throw new Error("expected created");
    expect(state.link).toMatch(/^\/invites\/[A-Za-z0-9_-]{43}$/);

    const token = state.link.replace("/invites/", "");
    expect(mocks.inviteCreate).toHaveBeenCalledWith({
      data: {
        venueId: "venue-a",
        email: "sam@example.com",
        role: "STAFF",
        staffRoleId: "sr-server",
        tokenHash: hashInviteToken(token),
        invitedById: "u-owner",
        expiresAt: new Date("2026-12-18T12:00:00Z"),
      },
      select: { id: true },
    });
  });

  it("stores only the token hash, never the token", async () => {
    const state = await createInvite("venue-a", initialCreateInviteState, form(STAFF_FORM));
    if (state.status !== "created") throw new Error("expected created");

    const token = state.link.replace("/invites/", "");
    expect(JSON.stringify(mocks.inviteCreate.mock.calls[0][0])).not.toContain(token);
  });

  it("creates a MANAGER invite with no job role", async () => {
    await createInvite(
      "venue-a",
      initialCreateInviteState,
      form({ email: "marco@example.com", role: "MANAGER", staffRoleId: "" }),
    );

    expect(mocks.staffRoleFindFirst).not.toHaveBeenCalled();
    expect(mocks.inviteCreate.mock.calls[0][0].data).toMatchObject({
      role: "MANAGER",
      staffRoleId: null,
    });
  });

  it("rejects a MANAGER invite with a job role and writes nothing (#27)", async () => {
    const state = await createInvite(
      "venue-a",
      initialCreateInviteState,
      form({ email: "marco@example.com", role: "MANAGER", staffRoleId: "sr-server" }),
    );

    expect(state).toMatchObject({
      status: "invalid",
      fieldErrors: { staffRoleId: TIP_POOL_EXCLUSION_MESSAGE },
    });
    expect(mocks.inviteCreate).not.toHaveBeenCalled();
  });

  it("rejects a job role from another venue (IDOR)", async () => {
    mocks.staffRoleFindFirst.mockResolvedValue(null);

    const state = await createInvite(
      "venue-a",
      initialCreateInviteState,
      form({ ...STAFF_FORM, staffRoleId: "sr-venue-b" }),
    );

    expect(mocks.staffRoleFindFirst).toHaveBeenCalledWith({
      where: { id: "sr-venue-b", venueId: "venue-a" },
      select: { id: true },
    });
    expect(state).toMatchObject({
      status: "invalid",
      fieldErrors: { staffRoleId: "Choose a job role from this venue" },
    });
    expect(mocks.inviteCreate).not.toHaveBeenCalled();
  });

  it("rejects an email that already belongs to a member of this venue", async () => {
    mocks.membershipFindFirst.mockResolvedValue({ id: "m-sam" });

    const state = await createInvite("venue-a", initialCreateInviteState, form(STAFF_FORM));

    expect(mocks.membershipFindFirst).toHaveBeenCalledWith({
      where: {
        venueId: "venue-a",
        removedAt: null,
        user: { email: { equals: "sam@example.com", mode: "insensitive" } },
      },
      select: { id: true },
    });
    expect(state).toMatchObject({
      status: "invalid",
      fieldErrors: { email: "Already a member of this venue" },
    });
    expect(mocks.inviteCreate).not.toHaveBeenCalled();
  });

  it("returns field errors for invalid input and writes nothing", async () => {
    const state = await createInvite(
      "venue-a",
      initialCreateInviteState,
      form({ email: "nope", role: "OWNER", staffRoleId: "" }),
    );

    expect(state).toEqual({
      status: "invalid",
      values: { email: "nope", role: "OWNER", staffRoleId: "" },
      fieldErrors: { email: "Enter a valid email address", role: "Choose MANAGER or STAFF" },
    });
    expect(mocks.inviteCreate).not.toHaveBeenCalled();
  });

  it("returns a generic error when the database write fails", async () => {
    mocks.inviteCreate.mockRejectedValue(new Error("db down"));

    const state = await createInvite("venue-a", initialCreateInviteState, form(STAFF_FORM));

    expect(state).toMatchObject({
      status: "invalid",
      fieldErrors: {},
      formError: "Could not create the invite. Please try again.",
    });
  });
});

describe("createInvite is owner-only (#23 AC4)", () => {
  it("asks requireRole for exactly the OWNER role in the given venue", async () => {
    await createInvite("venue-a", initialCreateInviteState, form(STAFF_FORM));
    expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER"]);
  });

  it.each([
    ["a MANAGER", new ForbiddenError()],
    ["a STAFF member", new ForbiddenError()],
    ["an owner of another venue", new ForbiddenError()],
    ["a signed-out user", new NotSignedInError()],
  ])("rejects %s and writes nothing", async (_who, error) => {
    mocks.requireRole.mockRejectedValue(error);

    await expect(
      createInvite("venue-a", initialCreateInviteState, form(STAFF_FORM)),
    ).rejects.toThrow(error.constructor as new () => Error);
    expect(mocks.staffRoleFindFirst).not.toHaveBeenCalled();
    expect(mocks.membershipFindFirst).not.toHaveBeenCalled();
    expect(mocks.inviteCreate).not.toHaveBeenCalled();
  });

  it("uses the venue from the checked membership, not a venueId in the form", async () => {
    await createInvite(
      "venue-a",
      initialCreateInviteState,
      form({ ...STAFF_FORM, venueId: "venue-b", invitedById: "u-x" }),
    );
    expect(mocks.inviteCreate.mock.calls[0][0].data).toMatchObject({
      venueId: "venue-a",
      invitedById: "u-owner",
    });
  });
});
