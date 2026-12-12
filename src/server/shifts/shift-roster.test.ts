// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Decimal } from "../generated/prisma/internal/prismaNamespace";
import { ForbiddenError } from "../auth/role-guard";
import { listShiftRoster, readShiftRoster } from "./shift-roster";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  findMany: vi.fn(),
}));

vi.mock("../auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("../prisma", () => ({
  getPrisma: () => ({ membership: { findMany: mocks.findMany } }),
}));

beforeEach(() => {
  mocks.requireRole.mockReset();
  mocks.findMany.mockReset();
});

describe("listShiftRoster (#24 AC1)", () => {
  it("lists the venue's STAFF members with their role points", async () => {
    mocks.requireRole.mockResolvedValue({ userId: "u-mgr", venueId: "v-1", role: "MANAGER" });
    mocks.findMany.mockResolvedValue([
      {
        id: "m-sam",
        role: "STAFF",
        user: { name: "Sam Server", email: "sam@example.com" },
        staffRole: { name: "Server", points: new Decimal("1.00") },
      },
      {
        id: "m-ben",
        role: "STAFF",
        user: { name: "Ben Busser", email: "ben@example.com" },
        staffRole: { name: "Busser", points: new Decimal("0.50") },
      },
    ]);

    await expect(listShiftRoster("v-1")).resolves.toEqual([
      {
        membershipId: "m-sam",
        role: "STAFF",
        name: "Sam Server",
        staffRoleName: "Server",
        points: 1,
      },
      {
        membershipId: "m-ben",
        role: "STAFF",
        name: "Ben Busser",
        staffRoleName: "Busser",
        points: 0.5,
      },
    ]);
    expect(mocks.requireRole).toHaveBeenCalledWith("v-1", ["OWNER", "MANAGER"]);
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { venueId: "v-1", role: "STAFF" } }),
    );
  });

  it("gives a member with no staff role 1.0 points and falls back to their email", async () => {
    mocks.requireRole.mockResolvedValue({ userId: "u-own", venueId: "v-1", role: "OWNER" });
    mocks.findMany.mockResolvedValue([
      {
        id: "m-new",
        role: "STAFF",
        user: { name: null, email: "new@example.com" },
        staffRole: null,
      },
    ]);

    await expect(listShiftRoster("v-1")).resolves.toEqual([
      {
        membershipId: "m-new",
        role: "STAFF",
        name: "new@example.com",
        staffRoleName: null,
        points: 1,
      },
    ]);
  });

  it("does not query when the caller is not an OWNER or MANAGER of the venue", async () => {
    mocks.requireRole.mockRejectedValue(new ForbiddenError());

    await expect(listShiftRoster("v-1")).rejects.toThrow(ForbiddenError);
    expect(mocks.findMany).not.toHaveBeenCalled();
  });
});

describe("readShiftRoster (#61 AC2)", () => {
  it("reads the venue's STAFF with the given client and keeps each member's role", async () => {
    const findMany = vi.fn().mockResolvedValue([
      {
        id: "m-sam",
        role: "STAFF",
        user: { name: "Sam Server", email: "sam@example.com" },
        staffRole: { name: "Server", points: new Decimal("1.00") },
      },
    ]);
    const tx = { membership: { findMany } } as unknown as Parameters<typeof readShiftRoster>[0];

    await expect(readShiftRoster(tx, "v-1")).resolves.toEqual([
      {
        membershipId: "m-sam",
        role: "STAFF",
        name: "Sam Server",
        staffRoleName: "Server",
        points: 1,
      },
    ]);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { venueId: "v-1", role: "STAFF" },
        select: expect.objectContaining({ role: true }),
      }),
    );
    expect(mocks.findMany).not.toHaveBeenCalled();
  });
});
