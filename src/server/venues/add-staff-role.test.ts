// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, NotSignedInError } from "../auth/role-guard";
import { addStaffRole } from "./add-staff-role";
import { initialSettingsFormState } from "./settings-form-state";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  staffRoleCreate: vi.fn(),
  auditLogCreate: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("../auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("../prisma", () => {
  const tx = {
    staffRole: { create: mocks.staffRoleCreate },
    auditLog: { create: mocks.auditLogCreate },
  };
  return {
    getPrisma: () => ({
      $transaction: (fn: (t: typeof tx) => Promise<unknown>) => fn(tx),
    }),
  };
});

const OWNER = { id: "m-owner", userId: "u-owner", venueId: "venue-a", role: "OWNER" };

function add(fields: Record<string, string>, venueId = "venue-a") {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  return addStaffRole(venueId, initialSettingsFormState, form);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.requireRole.mockResolvedValue(OWNER);
  mocks.staffRoleCreate.mockResolvedValue({ id: "sr-bar" });
  mocks.auditLogCreate.mockResolvedValue({});
});

describe("addStaffRole (#26 AC2: owner adds a staff role)", () => {
  it("creates the role in the owner's venue and writes an audit row", async () => {
    await expect(add({ name: " Bartender ", points: "0.75" })).resolves.toEqual({
      status: "saved",
    });

    expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER"]);
    expect(mocks.staffRoleCreate).toHaveBeenCalledWith({
      data: { venueId: "venue-a", name: "Bartender", points: 0.75, isSupervisor: false },
      select: { id: true },
    });
    expect(mocks.auditLogCreate).toHaveBeenCalledWith({
      data: {
        venueId: "venue-a",
        actorId: "u-owner",
        action: "staff_role.created",
        entityType: "StaffRole",
        entityId: "sr-bar",
        after: { name: "Bartender", points: 0.75, isSupervisor: false },
      },
    });
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("ignores a venueId sent in the form and uses the owner's venue", async () => {
    await add({ name: "Host", points: "1", venueId: "venue-b" });

    expect(mocks.staffRoleCreate).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ venueId: "venue-a" }) }),
    );
  });

  it("returns field errors for bad input and writes nothing", async () => {
    await expect(add({ name: "", points: "0" })).resolves.toEqual({
      status: "invalid",
      fieldErrors: {
        name: "Role name is required",
        points: "Points must be between 0.01 and 99.99",
      },
    });
    expect(mocks.staffRoleCreate).not.toHaveBeenCalled();
  });

  it("explains a duplicate name in this venue", async () => {
    mocks.staffRoleCreate.mockRejectedValue(Object.assign(new Error("unique"), { code: "P2002" }));

    await expect(add({ name: "Server", points: "1" })).resolves.toEqual({
      status: "invalid",
      fieldErrors: { name: "This venue already has a role with that name" },
    });
  });

  it("returns a generic error when the database write fails", async () => {
    mocks.staffRoleCreate.mockRejectedValue(new Error("db down"));

    await expect(add({ name: "Server", points: "1" })).resolves.toEqual({
      status: "invalid",
      fieldErrors: {},
      formError: "Could not save the role. Please try again.",
    });
  });
});

describe("only the OWNER can change rules (#26 AC5)", () => {
  it("rethrows unexpected errors from the guard", async () => {
    mocks.requireRole.mockRejectedValue(new Error("db down"));

    await expect(add({ name: "Host", points: "1" })).rejects.toThrow("db down");
  });

  it.each([
    ["a MANAGER", new ForbiddenError()],
    ["a STAFF member", new ForbiddenError()],
    ["an owner of another venue", new ForbiddenError()],
    ["a signed-out user", new NotSignedInError()],
  ])("rejects %s and writes nothing", async (_who, error) => {
    mocks.requireRole.mockRejectedValue(error);

    await expect(add({ name: "Host", points: "1" })).resolves.toEqual({
      status: "invalid",
      fieldErrors: {},
      formError:
        error instanceof NotSignedInError
          ? "Sign in to change settings"
          : "You can't change this venue's settings",
    });
    expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER"]);
    expect(mocks.staffRoleCreate).not.toHaveBeenCalled();
    expect(mocks.auditLogCreate).not.toHaveBeenCalled();
  });
});

describe("addStaffRole supervisor flag (#27)", () => {
  it("saves a role marked supervisor and records the flag in the audit row", async () => {
    await add({ name: "Shift lead", points: "1", isSupervisor: "on" });

    expect(mocks.staffRoleCreate).toHaveBeenCalledWith({
      data: { venueId: "venue-a", name: "Shift lead", points: 1, isSupervisor: true },
      select: { id: true },
    });
    expect(mocks.auditLogCreate.mock.calls[0][0].data.after).toEqual({
      name: "Shift lead",
      points: 1,
      isSupervisor: true,
    });
  });
});
