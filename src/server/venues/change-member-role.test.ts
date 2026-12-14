// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, NotSignedInError } from "../auth/role-guard";
import { TIP_POOL_EXCLUSION_MESSAGE } from "@/lib/split/tip-pool-rule";
import { changeMemberRole } from "./change-member-role";
import { initialChangeMemberRoleState } from "./change-member-role-state";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  membershipFindFirst: vi.fn(),
  staffRoleFindFirst: vi.fn(),
  membershipUpdate: vi.fn(),
  auditLogCreate: vi.fn(),
  refresh: vi.fn(),
  lockVenue: vi.fn(),
}));

vi.mock("../auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("../prisma", () => {
  const tx = {
    $queryRaw: mocks.lockVenue,
    membership: { findFirst: mocks.membershipFindFirst, update: mocks.membershipUpdate },
    auditLog: { create: mocks.auditLogCreate },
  };
  return {
    getPrisma: () => ({
      membership: { findFirst: mocks.membershipFindFirst },
      staffRole: { findFirst: mocks.staffRoleFindFirst },
      $transaction: (fn: (t: typeof tx) => Promise<unknown>) => fn(tx),
    }),
  };
});

const OWNER = { id: "m-owner", userId: "u-owner", venueId: "venue-a", role: "OWNER" };
const SAM = { id: "m-sam", role: "STAFF", staffRoleId: "sr-server" };

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

const change = (membershipId: string, fields: Record<string, string>) =>
  changeMemberRole("venue-a", membershipId, initialChangeMemberRoleState, form(fields));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.requireRole.mockResolvedValue(OWNER);
  mocks.membershipFindFirst.mockResolvedValue(SAM);
  mocks.staffRoleFindFirst.mockResolvedValue({ id: "sr-busser" });
  mocks.membershipUpdate.mockResolvedValue({});
  mocks.auditLogCreate.mockResolvedValue({});
});

describe("changeMemberRole (#23 AC4)", () => {
  it("promotes STAFF to MANAGER, clears the job role and writes an audit row", async () => {
    await expect(change("m-sam", { role: "MANAGER", staffRoleId: "" })).resolves.toEqual({
      status: "saved",
    });

    expect(mocks.membershipUpdate).toHaveBeenCalledWith({
      where: { id: "m-sam" },
      data: { role: "MANAGER", staffRoleId: null },
    });
    expect(mocks.auditLogCreate).toHaveBeenCalledWith({
      data: {
        venueId: "venue-a",
        actorId: "u-owner",
        action: "membership.role_changed",
        entityType: "Membership",
        entityId: "m-sam",
        before: { role: "STAFF", staffRoleId: "sr-server" },
        after: { role: "MANAGER", staffRoleId: null },
      },
    });
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("changes a member's job role within this venue", async () => {
    await change("m-sam", { role: "STAFF", staffRoleId: "sr-busser" });

    expect(mocks.staffRoleFindFirst).toHaveBeenCalledWith({
      where: { id: "sr-busser", venueId: "venue-a" },
      select: { id: true },
    });
    expect(mocks.membershipUpdate).toHaveBeenCalledWith({
      where: { id: "m-sam" },
      data: { role: "STAFF", staffRoleId: "sr-busser" },
    });
  });

  it("asks requireRole for exactly the OWNER role in the given venue", async () => {
    await change("m-sam", { role: "MANAGER" });
    expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER"]);
  });

  it.each([
    ["a MANAGER", new ForbiddenError()],
    ["a STAFF member", new ForbiddenError()],
    ["an owner of another venue", new ForbiddenError()],
    ["a signed-out user", new NotSignedInError()],
  ])("rejects %s and writes nothing", async (_who, error) => {
    mocks.requireRole.mockRejectedValue(error);

    await expect(change("m-sam", { role: "MANAGER" })).rejects.toThrow(
      error.constructor as new () => Error,
    );
    expect(mocks.membershipFindFirst).not.toHaveBeenCalled();
    expect(mocks.membershipUpdate).not.toHaveBeenCalled();
    expect(mocks.auditLogCreate).not.toHaveBeenCalled();
  });

  it("only finds memberships in the owner's venue (IDOR)", async () => {
    mocks.membershipFindFirst.mockResolvedValue(null);

    const state = await change("m-in-venue-b", { role: "MANAGER" });

    expect(mocks.membershipFindFirst).toHaveBeenCalledWith({
      where: { id: "m-in-venue-b", venueId: "venue-a", removedAt: null },
      select: { id: true, role: true, staffRoleId: true },
    });
    expect(state).toEqual({ status: "invalid", fieldErrors: {}, formError: "Member not found." });
    expect(mocks.membershipUpdate).not.toHaveBeenCalled();
  });

  it("never changes the OWNER's membership", async () => {
    mocks.membershipFindFirst.mockResolvedValue({
      id: "m-owner",
      role: "OWNER",
      staffRoleId: null,
    });

    const state = await change("m-owner", { role: "STAFF", staffRoleId: "sr-server" });

    expect(state).toEqual({
      status: "invalid",
      fieldErrors: {},
      formError: "The owner's role cannot be changed.",
    });
    expect(mocks.membershipUpdate).not.toHaveBeenCalled();
  });

  it("cannot make anyone an OWNER", async () => {
    const state = await change("m-sam", { role: "OWNER" });

    expect(state).toMatchObject({
      status: "invalid",
      fieldErrors: { role: "Choose MANAGER or STAFF" },
    });
    expect(mocks.membershipUpdate).not.toHaveBeenCalled();
  });

  it("rejects a job role from another venue", async () => {
    mocks.staffRoleFindFirst.mockResolvedValue(null);

    const state = await change("m-sam", { role: "STAFF", staffRoleId: "sr-venue-b" });

    expect(state).toMatchObject({
      status: "invalid",
      fieldErrors: { staffRoleId: "Choose a job role from this venue" },
    });
    expect(mocks.membershipUpdate).not.toHaveBeenCalled();
  });

  it("rejects a malformed membership id without a lookup", async () => {
    const state = await change("'; drop table", { role: "MANAGER" });

    expect(state).toMatchObject({ status: "invalid", formError: "Member not found." });
    expect(mocks.membershipFindFirst).not.toHaveBeenCalled();
  });

  it("returns a generic error when the database write fails", async () => {
    mocks.membershipUpdate.mockRejectedValue(new Error("db down"));

    await expect(change("m-sam", { role: "MANAGER" })).resolves.toEqual({
      status: "invalid",
      fieldErrors: {},
      formError: "Could not change the role. Please try again.",
    });
  });
});

describe("changeMemberRole serialises with shift approval (#61 AC2)", () => {
  it("locks the venue row inside the transaction before changing the role", async () => {
    await change("m-sam", { role: "MANAGER", staffRoleId: "" });

    expect(mocks.lockVenue).toHaveBeenCalledTimes(1);
    const [sql, ...params] = mocks.lockVenue.mock.calls[0];
    expect((sql as TemplateStringsArray).join("?")).toMatch(
      /FROM "Venue" WHERE "id" = \? FOR UPDATE/,
    );
    expect(params).toEqual(["venue-a"]);
    expect(mocks.lockVenue.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.membershipUpdate.mock.invocationCallOrder[0],
    );
  });
});

describe("changeMemberRole reads the member under the lock (#62 security review Low 3)", () => {
  it("reads the member's current role after locking the venue row", async () => {
    await change("m-sam", { role: "MANAGER", staffRoleId: "" });

    expect(mocks.lockVenue.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.membershipFindFirst.mock.invocationCallOrder[0],
    );
  });
});

describe("changeMemberRole keeps managers out of the tip pool (#27)", () => {
  it("rejects a MANAGER with a job role and writes nothing", async () => {
    await expect(change("m-sam", { role: "MANAGER", staffRoleId: "sr-server" })).resolves.toEqual({
      status: "invalid",
      fieldErrors: { staffRoleId: TIP_POOL_EXCLUSION_MESSAGE },
    });
    expect(mocks.membershipUpdate).not.toHaveBeenCalled();
    expect(mocks.auditLogCreate).not.toHaveBeenCalled();
  });
});
