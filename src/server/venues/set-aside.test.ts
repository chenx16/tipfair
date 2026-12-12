// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "../auth/role-guard";
import { loadSetAside, readSetAside } from "./set-aside";

const mocks = vi.hoisted(() => ({ requireRole: vi.fn(), findUnique: vi.fn() }));

vi.mock("../auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("../prisma", () => ({
  getPrisma: () => ({ poolingRule: { findUnique: mocks.findUnique } }),
}));

const DB = { poolingRule: { findUnique: mocks.findUnique } } as unknown as Parameters<
  typeof readSetAside
>[0];

beforeEach(() => {
  mocks.requireRole.mockReset();
  mocks.findUnique.mockReset();
});

describe("readSetAside (#32)", () => {
  it("returns the venue's set-aside role and percent", async () => {
    mocks.findUnique.mockResolvedValue({
      setAsidePercent: 10,
      setAsideStaffRole: { id: "sr-bar", name: "Bar", isSupervisor: false },
    });

    await expect(readSetAside(DB, "venue-a")).resolves.toEqual({
      staffRoleId: "sr-bar",
      staffRoleName: "Bar",
      percent: 10,
    });
    expect(mocks.findUnique).toHaveBeenCalledWith({
      where: { venueId: "venue-a" },
      select: {
        setAsidePercent: true,
        setAsideStaffRole: { select: { id: true, name: true, isSupervisor: true } },
      },
    });
  });

  it.each([
    ["no saved rule", null],
    ["no set-aside role", { setAsidePercent: 10, setAsideStaffRole: null }],
    [
      "no percent",
      {
        setAsidePercent: null,
        setAsideStaffRole: { id: "sr-bar", name: "Bar", isSupervisor: false },
      },
    ],
    [
      "a supervisor role (no share at all, #27)",
      {
        setAsidePercent: 10,
        setAsideStaffRole: { id: "sr-lead", name: "Lead", isSupervisor: true },
      },
    ],
  ])("returns null for %s", async (_name, row) => {
    mocks.findUnique.mockResolvedValue(row);

    await expect(readSetAside(DB, "venue-a")).resolves.toBeNull();
  });
});

describe("loadSetAside access (#32)", () => {
  it("is for OWNER or MANAGER of the venue", async () => {
    mocks.requireRole.mockRejectedValue(new ForbiddenError());

    await expect(loadSetAside("venue-a")).rejects.toThrow(ForbiddenError);
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });
});
