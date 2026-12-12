// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Decimal } from "../generated/prisma/internal/prismaNamespace";
import { ForbiddenError } from "../auth/role-guard";
import { loadSavedShift, readSavedShift } from "./saved-shift";

const mocks = vi.hoisted(() => ({ requireRole: vi.fn(), findFirst: vi.fn() }));

vi.mock("../auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("../prisma", () => ({ getPrisma: () => ({ shift: { findFirst: mocks.findFirst } }) }));

const DB = { shift: { findFirst: mocks.findFirst } } as unknown as Parameters<
  typeof readSavedShift
>[0];

const ROW = {
  id: "shift-1",
  date: new Date("2026-12-11T00:00:00.000Z"),
  totalCents: 10000,
  ruleType: "HOURS_X_POINTS",
  setAsidePercent: 10,
  updatedAt: new Date("2026-12-11T20:00:00.000Z"),
  entries: [
    {
      membershipId: "m-sam",
      hours: new Decimal("6.00"),
      points: new Decimal("1.00"),
      inSetAside: false,
      membership: { user: { name: "Sam Server", email: "sam@example.com" } },
    },
    {
      membershipId: "m-ben",
      hours: new Decimal("4.00"),
      points: new Decimal("0.50"),
      inSetAside: true,
      membership: { user: { name: null, email: "ben@example.com" } },
    },
  ],
  shares: [
    { membershipId: "m-ben", amountCents: 2500 },
    { membershipId: "m-sam", amountCents: 7500 },
  ],
};

beforeEach(() => {
  mocks.requireRole.mockReset();
  mocks.findFirst.mockReset();
});

describe("readSavedShift (#31 AC1)", () => {
  it("loads an APPROVED shift scoped to the venue (IDOR) and maps entries with their shares", async () => {
    mocks.findFirst.mockResolvedValue(ROW);

    await expect(readSavedShift(DB, "venue-a", "shift-1")).resolves.toEqual({
      id: "shift-1",
      date: "2026-12-11",
      totalCents: 10000,
      ruleType: "HOURS_X_POINTS",
      setAsidePercent: 10,
      version: "2026-12-11T20:00:00.000Z",
      entries: [
        {
          membershipId: "m-sam",
          name: "Sam Server",
          hours: 6,
          points: 1,
          cents: 7500,
          inSetAside: false,
        },
        {
          membershipId: "m-ben",
          name: "ben@example.com",
          hours: 4,
          points: 0.5,
          cents: 2500,
          inSetAside: true,
        },
      ],
    });
    expect(mocks.findFirst.mock.calls[0][0].where).toEqual({
      id: "shift-1",
      venueId: "venue-a",
      status: "APPROVED",
    });
  });

  it("returns null when the shift is not an approved shift of this venue", async () => {
    mocks.findFirst.mockResolvedValue(null);

    await expect(readSavedShift(DB, "venue-a", "shift-of-venue-b")).resolves.toBeNull();
  });
});

describe("loadSavedShift access (#31 AC1)", () => {
  it("checks OWNER or MANAGER of the venue first", async () => {
    mocks.requireRole.mockResolvedValue({ venueId: "venue-a", userId: "u-mgr", role: "MANAGER" });
    mocks.findFirst.mockResolvedValue(ROW);

    await loadSavedShift("venue-a", "shift-1");

    expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER", "MANAGER"]);
  });

  it("does not read the shift for STAFF", async () => {
    mocks.requireRole.mockRejectedValue(new ForbiddenError());

    await expect(loadSavedShift("venue-a", "shift-1")).rejects.toThrow(ForbiddenError);
    expect(mocks.findFirst).not.toHaveBeenCalled();
  });
});
