// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "../auth/role-guard";
import { listVenueShifts } from "./list-venue-shifts";

const mocks = vi.hoisted(() => ({ requireRole: vi.fn(), findMany: vi.fn() }));

vi.mock("../auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("../prisma", () => ({ getPrisma: () => ({ shift: { findMany: mocks.findMany } }) }));

beforeEach(() => {
  mocks.requireRole.mockReset();
  mocks.findMany.mockReset();
});

describe("listVenueShifts (#31 AC1)", () => {
  it("lists the venue's APPROVED shifts, newest first, for OWNER or MANAGER", async () => {
    mocks.requireRole.mockResolvedValue({ venueId: "venue-a", userId: "u-mgr", role: "MANAGER" });
    mocks.findMany.mockResolvedValue([
      {
        id: "shift-2",
        date: new Date("2026-12-11T00:00:00.000Z"),
        totalCents: 10000,
        _count: { entries: 2 },
      },
    ]);

    await expect(listVenueShifts("venue-a")).resolves.toEqual([
      { shiftId: "shift-2", date: "2026-12-11", totalCents: 10000, staffCount: 2 },
    ]);
    expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER", "MANAGER"]);
    expect(mocks.findMany).toHaveBeenCalledWith({
      where: { venueId: "venue-a", status: "APPROVED" },
      select: { id: true, date: true, totalCents: true, _count: { select: { entries: true } } },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 100,
    });
  });

  it("does not query for STAFF", async () => {
    mocks.requireRole.mockRejectedValue(new ForbiddenError());

    await expect(listVenueShifts("venue-a")).rejects.toThrow(ForbiddenError);
    expect(mocks.findMany).not.toHaveBeenCalled();
  });
});
