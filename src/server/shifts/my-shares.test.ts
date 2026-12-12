// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Decimal } from "../generated/prisma/internal/prismaNamespace";
import { listMyApprovedShares } from "./my-shares";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  findMany: vi.fn(),
}));

vi.mock("../auth/current-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("../prisma", () => ({
  getPrisma: () => ({ shiftShare: { findMany: mocks.findMany } }),
}));

const SAM_AND_BEN_ENTRIES = [
  { membershipId: "m-sam", hours: new Decimal("6.00"), points: new Decimal("1.00") },
  { membershipId: "m-ben", hours: new Decimal("4.00"), points: new Decimal("0.50") },
];

/** One of Sam's shares as the database returns it. */
function samShare(ruleType: "HOURS" | "POINTS" | "HOURS_X_POINTS" | null): object {
  return {
    membershipId: "m-sam",
    amountCents: 6667,
    leftoverCents: 1,
    shift: {
      id: "shift-1",
      date: new Date("2026-12-11T00:00:00.000Z"),
      totalCents: 10000,
      ruleType,
      venue: { name: "Demo Café" },
      entries: SAM_AND_BEN_ENTRIES,
    },
  };
}

beforeEach(() => {
  mocks.requireUser.mockReset();
  mocks.findMany.mockReset();
});

describe("listMyApprovedShares (#24 AC4)", () => {
  it("lists only the signed-in user's own shares on APPROVED shifts", async () => {
    mocks.requireUser.mockResolvedValue({ id: "u-sam", name: "Sam", email: null });
    mocks.findMany.mockResolvedValue([
      {
        membershipId: "m-sam",
        amountCents: 7500,
        leftoverCents: 1,
        shift: {
          id: "shift-1",
          date: new Date("2026-12-11T00:00:00.000Z"),
          totalCents: 10000,
          ruleType: "HOURS_X_POINTS",
          venue: { name: "Demo Café" },
          entries: SAM_AND_BEN_ENTRIES,
        },
      },
    ]);

    await expect(listMyApprovedShares()).resolves.toEqual([
      {
        shiftId: "shift-1",
        venueName: "Demo Café",
        date: "2026-12-11",
        amountCents: 7500,
        leftoverCents: 1,
        totalCents: 10000,
        hours: 6,
        points: 1,
        weight: "6.00",
        totalWeight: "8.00",
      },
    ]);
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { membership: { userId: "u-sam" }, shift: { status: "APPROVED" } },
      }),
    );
  });

  it("does not query when the user is signed out (requireUser redirects)", async () => {
    mocks.requireUser.mockRejectedValue(new Error("NEXT_REDIRECT /"));

    await expect(listMyApprovedShares()).rejects.toThrow("NEXT_REDIRECT /");
    expect(mocks.findMany).not.toHaveBeenCalled();
  });
});

describe("listMyApprovedShares breakdown (#29 AC2)", () => {
  beforeEach(() => {
    mocks.requireUser.mockResolvedValue({ id: "u-sam", name: "Sam", email: null });
  });

  it("weighs the shift under the rule that split it (POINTS: 1 of 1.5)", async () => {
    mocks.findMany.mockResolvedValue([samShare("POINTS")]);

    const [share] = await listMyApprovedShares();

    expect(share).toMatchObject({
      totalCents: 10000,
      hours: 6,
      points: 1,
      weight: "1.00",
      totalWeight: "1.50",
    });
  });

  it("shows hours and points but no weights for a shift approved before the rule was recorded", async () => {
    mocks.findMany.mockResolvedValue([samShare(null)]);

    const [share] = await listMyApprovedShares();

    expect(share).toMatchObject({ hours: 6, points: 1, weight: null, totalWeight: null });
  });
});

describe("listMyApprovedShares shows only the caller's own data (#29 AC3)", () => {
  it("returns only the total weight, never another member's id, hours or points", async () => {
    mocks.requireUser.mockResolvedValue({ id: "u-sam", name: "Sam", email: null });
    mocks.findMany.mockResolvedValue([samShare("HOURS_X_POINTS")]);

    const shares = await listMyApprovedShares();

    expect(Object.keys(shares[0]).sort()).toEqual(
      [
        "amountCents",
        "date",
        "hours",
        "leftoverCents",
        "points",
        "shiftId",
        "totalCents",
        "totalWeight",
        "venueName",
        "weight",
      ].sort(),
    );
    expect(JSON.stringify(shares)).not.toContain("m-ben");
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { membership: { userId: "u-sam" }, shift: { status: "APPROVED" } },
      }),
    );
  });
});
