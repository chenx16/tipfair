// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, NotSignedInError } from "../auth/role-guard";
import { Decimal } from "../generated/prisma/internal/prismaNamespace";
import { initialSettingsFormState } from "./settings-form-state";
import { updateStaffRole } from "./update-staff-role";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  staffRoleFindFirst: vi.fn(),
  staffRoleUpdate: vi.fn(),
  auditLogCreate: vi.fn(),
  lockVenue: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("../auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("../prisma", () => {
  // The current role is read inside the transaction, after locking the venue row (#26 review Low 3).
  const tx = {
    $queryRaw: mocks.lockVenue,
    staffRole: { findFirst: mocks.staffRoleFindFirst, update: mocks.staffRoleUpdate },
    auditLog: { create: mocks.auditLogCreate },
  };
  return {
    getPrisma: () => ({
      $transaction: (fn: (t: typeof tx) => Promise<unknown>) => fn(tx),
    }),
  };
});

const OWNER = { id: "m-owner", userId: "u-owner", venueId: "venue-a", role: "OWNER" };
const BUSSER = {
  id: "sr-busser",
  name: "Busser",
  points: new Decimal("0.50"),
  isSupervisor: false,
};

function update(staffRoleId: string, fields: Record<string, string>) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  return updateStaffRole("venue-a", staffRoleId, initialSettingsFormState, form);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.requireRole.mockResolvedValue(OWNER);
  mocks.staffRoleFindFirst.mockResolvedValue(BUSSER);
  mocks.staffRoleUpdate.mockResolvedValue({});
  mocks.auditLogCreate.mockResolvedValue({});
  mocks.lockVenue.mockResolvedValue([{ id: "venue-a" }]);
});

describe("updateStaffRole (#26 AC2: owner edits a staff role)", () => {
  it("updates a role in the owner's venue and writes an audit row with before and after", async () => {
    await expect(update("sr-busser", { name: "Runner", points: "0.75" })).resolves.toEqual({
      status: "saved",
    });

    expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER"]);
    expect(mocks.staffRoleFindFirst).toHaveBeenCalledWith({
      where: { id: "sr-busser", venueId: "venue-a" },
      select: { id: true, name: true, points: true, isSupervisor: true },
    });
    expect(mocks.staffRoleUpdate).toHaveBeenCalledWith({
      where: { id: "sr-busser" },
      data: { name: "Runner", points: 0.75, isSupervisor: false },
    });
    expect(mocks.auditLogCreate).toHaveBeenCalledWith({
      data: {
        venueId: "venue-a",
        actorId: "u-owner",
        action: "staff_role.updated",
        entityType: "StaffRole",
        entityId: "sr-busser",
        before: { name: "Busser", points: 0.5, isSupervisor: false },
        after: { name: "Runner", points: 0.75, isSupervisor: false },
      },
    });
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("writes nothing when name and points are unchanged", async () => {
    await expect(update("sr-busser", { name: "Busser", points: "0.50" })).resolves.toEqual({
      status: "saved",
    });
    expect(mocks.staffRoleUpdate).not.toHaveBeenCalled();
    expect(mocks.auditLogCreate).not.toHaveBeenCalled();
  });

  it("only finds roles in the owner's venue (IDOR)", async () => {
    mocks.staffRoleFindFirst.mockResolvedValue(null);

    await expect(update("sr-in-venue-b", { name: "Server", points: "5" })).resolves.toEqual({
      status: "invalid",
      fieldErrors: {},
      formError: "Role not found.",
    });
    expect(mocks.staffRoleUpdate).not.toHaveBeenCalled();
  });

  it("rejects a malformed role id without a lookup", async () => {
    await expect(update("'; drop table", { name: "Server", points: "1" })).resolves.toMatchObject({
      status: "invalid",
      formError: "Role not found.",
    });
    expect(mocks.staffRoleFindFirst).not.toHaveBeenCalled();
  });

  it("returns field errors for bad input and writes nothing", async () => {
    await expect(update("sr-busser", { name: "Busser", points: "1.234" })).resolves.toEqual({
      status: "invalid",
      fieldErrors: { points: "Points must be a number with at most 2 decimals" },
    });
    expect(mocks.staffRoleUpdate).not.toHaveBeenCalled();
  });

  it("explains a rename onto another role's name", async () => {
    mocks.staffRoleUpdate.mockRejectedValue(Object.assign(new Error("unique"), { code: "P2002" }));

    await expect(update("sr-busser", { name: "Server", points: "0.5" })).resolves.toEqual({
      status: "invalid",
      fieldErrors: { name: "This venue already has a role with that name" },
    });
  });

  it("returns a generic error when the database write fails", async () => {
    mocks.staffRoleUpdate.mockRejectedValue(new Error("db down"));

    await expect(update("sr-busser", { name: "Busser", points: "2" })).resolves.toEqual({
      status: "invalid",
      fieldErrors: {},
      formError: "Could not save the role. Please try again.",
    });
  });
});

describe("only the OWNER can change rules (#26 AC5)", () => {
  it("rethrows unexpected errors from the guard", async () => {
    mocks.requireRole.mockRejectedValue(new Error("db down"));

    await expect(update("sr-busser", { name: "Runner", points: "2" })).rejects.toThrow("db down");
  });

  it.each([
    ["a MANAGER", new ForbiddenError()],
    ["a STAFF member", new ForbiddenError()],
    ["an owner of another venue", new ForbiddenError()],
    ["a signed-out user", new NotSignedInError()],
  ])("rejects %s and writes nothing", async (_who, error) => {
    mocks.requireRole.mockRejectedValue(error);

    await expect(update("sr-busser", { name: "Runner", points: "2" })).resolves.toEqual({
      status: "invalid",
      fieldErrors: {},
      formError:
        error instanceof NotSignedInError
          ? "Sign in to change settings"
          : "You can't change this venue's settings",
    });
    expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER"]);
    expect(mocks.staffRoleFindFirst).not.toHaveBeenCalled();
    expect(mocks.staffRoleUpdate).not.toHaveBeenCalled();
    expect(mocks.auditLogCreate).not.toHaveBeenCalled();
  });
});

describe("concurrent edits (#26 security review Low 3)", () => {
  it("locks the owner's venue row before reading the current role", async () => {
    await update("sr-busser", { name: "Runner", points: "0.75" });

    expect(mocks.lockVenue).toHaveBeenCalledTimes(1);
    const [sql, ...params] = mocks.lockVenue.mock.calls[0];
    expect((sql as TemplateStringsArray).join("?")).toMatch(
      /FROM "Venue" WHERE "id" = \? FOR UPDATE/,
    );
    expect(params).toEqual(["venue-a"]);
    expect(mocks.lockVenue.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.staffRoleFindFirst.mock.invocationCallOrder[0],
    );
  });
});

describe("updateStaffRole supervisor flag (#27)", () => {
  it("marks a role as supervisor and audits the flag before and after", async () => {
    await expect(
      update("sr-busser", { name: "Busser", points: "0.50", isSupervisor: "on" }),
    ).resolves.toEqual({ status: "saved" });

    expect(mocks.staffRoleUpdate).toHaveBeenCalledWith({
      where: { id: "sr-busser" },
      data: { name: "Busser", points: 0.5, isSupervisor: true },
    });
    const { before, after } = mocks.auditLogCreate.mock.calls[0][0].data;
    expect(before).toEqual({ name: "Busser", points: 0.5, isSupervisor: false });
    expect(after).toEqual({ name: "Busser", points: 0.5, isSupervisor: true });
  });

  it("unmarks a supervisor role when the checkbox is not ticked", async () => {
    mocks.staffRoleFindFirst.mockResolvedValue({ ...BUSSER, isSupervisor: true });

    await update("sr-busser", { name: "Busser", points: "0.50" });

    expect(mocks.staffRoleUpdate.mock.calls[0][0].data.isSupervisor).toBe(false);
  });
});
