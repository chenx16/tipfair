// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Decimal } from "../generated/prisma/internal/prismaNamespace";
import { countMyApprovedShares, listMyApprovedShares, SHARES_PAGE_SIZE } from "./my-shares";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  findMany: vi.fn(),
  count: vi.fn(),
}));

vi.mock("../auth/current-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("../prisma", () => ({
  getPrisma: () => ({ shiftShare: { findMany: mocks.findMany, count: mocks.count } }),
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
  mocks.count.mockReset();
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
        setAsidePercent: null,
        inSetAside: false,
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
        "inSetAside",
        "leftoverCents",
        "points",
        "setAsidePercent",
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

describe("listMyApprovedShares breakdown with a set-aside (#32)", () => {
  /** Sam (server) and Ben (busser, in a 10% set-aside), as the database returns them. */
  function setAsideShare(membershipId: "m-sam" | "m-ben"): object {
    return {
      membershipId,
      amountCents: membershipId === "m-sam" ? 9000 : 1000,
      leftoverCents: 0,
      shift: {
        id: "shift-1",
        date: new Date("2026-12-11T00:00:00.000Z"),
        totalCents: 10000,
        ruleType: "HOURS_X_POINTS",
        setAsidePercent: 10,
        venue: { name: "Demo Café" },
        entries: [
          { ...SAM_AND_BEN_ENTRIES[0], inSetAside: false },
          { ...SAM_AND_BEN_ENTRIES[1], inSetAside: true },
        ],
      },
    };
  }

  beforeEach(() => {
    mocks.requireUser.mockResolvedValue({ id: "u-x", name: "X", email: null });
  });

  it("weighs a member outside the set-aside against the others only", async () => {
    mocks.findMany.mockResolvedValue([setAsideShare("m-sam")]);

    const [share] = await listMyApprovedShares();

    expect(share).toMatchObject({
      weight: "6.00",
      totalWeight: "6.00",
      setAsidePercent: 10,
      inSetAside: false,
    });
  });

  it("weighs a member of the set-aside against their group only", async () => {
    mocks.findMany.mockResolvedValue([setAsideShare("m-ben")]);

    const [share] = await listMyApprovedShares();

    expect(share).toMatchObject({
      weight: "2.00",
      totalWeight: "2.00",
      setAsidePercent: 10,
      inSetAside: true,
    });
  });
});

describe("listMyApprovedShares: a set-aside that did not apply (#32 security review Low 2)", () => {
  it("shows no set-aside and weighs against everyone when the group had no hours", async () => {
    mocks.requireUser.mockResolvedValue({ id: "u-sam", name: "Sam", email: null });
    mocks.findMany.mockResolvedValue([
      {
        membershipId: "m-sam",
        amountCents: 10000,
        leftoverCents: 0,
        shift: {
          id: "shift-1",
          date: new Date("2026-12-11T00:00:00.000Z"),
          totalCents: 10000,
          ruleType: "HOURS_X_POINTS",
          setAsidePercent: 10,
          venue: { name: "Demo Café" },
          entries: [
            { ...SAM_AND_BEN_ENTRIES[0], inSetAside: false },
            { ...SAM_AND_BEN_ENTRIES[1], hours: new Decimal("0.00"), inSetAside: true },
          ],
        },
      },
    ]);

    const [share] = await listMyApprovedShares();

    expect(share).toMatchObject({
      weight: "6.00",
      totalWeight: "6.00",
      setAsidePercent: null,
      inSetAside: false,
    });
  });
});

describe("listMyApprovedShares filters on the server (#72 AC2)", () => {
  beforeEach(() => {
    mocks.requireUser.mockResolvedValue({ id: "u-sam", name: "Sam", email: null });
    mocks.findMany.mockResolvedValue([]);
  });

  function whereOfLastQuery(): unknown {
    return mocks.findMany.mock.calls.at(-1)?.[0].where;
  }

  it("keeps the unfiltered query when the filter is empty", async () => {
    await listMyApprovedShares({});

    expect(whereOfLastQuery()).toEqual({
      membership: { userId: "u-sam" },
      shift: { status: "APPROVED" },
    });
  });

  it("filters by shift date, both ends inclusive", async () => {
    await listMyApprovedShares({ from: "2026-12-01", to: "2026-12-13" });

    expect(whereOfLastQuery()).toEqual({
      membership: { userId: "u-sam" },
      shift: {
        status: "APPROVED",
        // `to` is inclusive: everything before the next day.
        date: {
          gte: new Date("2026-12-01T00:00:00.000Z"),
          lt: new Date("2026-12-14T00:00:00.000Z"),
        },
      },
    });
  });

  it("filters by an open-ended date range (from only, to only)", async () => {
    await listMyApprovedShares({ from: "2026-12-31" });
    expect(whereOfLastQuery()).toMatchObject({
      shift: { date: { gte: new Date("2026-12-31T00:00:00.000Z") } },
    });

    await listMyApprovedShares({ to: "2026-12-31" });
    expect(whereOfLastQuery()).toMatchObject({
      shift: { date: { lt: new Date("2027-01-01T00:00:00.000Z") } },
    });
  });

  it("filters by venue through the caller's own membership", async () => {
    await listMyApprovedShares({ venueId: "v-cafe" });

    expect(whereOfLastQuery()).toEqual({
      membership: { userId: "u-sam", venueId: "v-cafe" },
      shift: { status: "APPROVED" },
    });
  });

  it("returns nothing for a venue id that is not one of the caller's (no other venue's shares)", async () => {
    mocks.findMany.mockResolvedValue([]); // the database finds no membership of u-sam at v-other

    await expect(listMyApprovedShares({ venueId: "v-other" })).resolves.toEqual([]);
    expect(whereOfLastQuery()).toMatchObject({
      membership: { userId: "u-sam", venueId: "v-other" },
    });
  });

  it("filters by share amount in integer cents, both ends inclusive", async () => {
    await listMyApprovedShares({ minCents: 10000, maxCents: 30050 });

    expect(whereOfLastQuery()).toEqual({
      membership: { userId: "u-sam" },
      shift: { status: "APPROVED" },
      amountCents: { gte: 10000, lte: 30050 },
    });
  });

  it("combines every filter", async () => {
    await listMyApprovedShares({
      from: "2026-12-12",
      to: "2026-12-12",
      venueId: "v-cafe",
      minCents: 0,
      maxCents: 500,
    });

    expect(whereOfLastQuery()).toEqual({
      membership: { userId: "u-sam", venueId: "v-cafe" },
      shift: {
        status: "APPROVED",
        date: {
          gte: new Date("2026-12-12T00:00:00.000Z"),
          lt: new Date("2026-12-13T00:00:00.000Z"),
        },
      },
      amountCents: { gte: 0, lte: 500 },
    });
  });

  it("does not query when the user is signed out, whatever the filter", async () => {
    mocks.requireUser.mockRejectedValue(new Error("NEXT_REDIRECT /"));

    await expect(listMyApprovedShares({ venueId: "v-cafe" })).rejects.toThrow("NEXT_REDIRECT /");
    expect(mocks.findMany).not.toHaveBeenCalled();
  });
});

describe("listMyApprovedShares pages (#74 AC2)", () => {
  beforeEach(() => {
    mocks.requireUser.mockResolvedValue({ id: "u-sam", name: "Sam", email: null });
    mocks.findMany.mockResolvedValue([]);
  });

  it("reads page 1 by default: the newest 50, with a deterministic order", async () => {
    await listMyApprovedShares({});

    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ shift: { date: "desc" } }, { createdAt: "desc" }, { id: "desc" }],
        skip: 0,
        take: SHARES_PAGE_SIZE,
      }),
    );
    expect(SHARES_PAGE_SIZE).toBe(50);
  });

  it("skips the earlier pages", async () => {
    await listMyApprovedShares({ venueId: "v-cafe" }, 3);

    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          membership: { userId: "u-sam", venueId: "v-cafe" },
          shift: { status: "APPROVED" },
        },
        skip: 100,
        take: 50,
      }),
    );
  });
});

describe("countMyApprovedShares (#74 AC2)", () => {
  beforeEach(() => {
    mocks.requireUser.mockResolvedValue({ id: "u-sam", name: "Sam", email: null });
  });

  it("counts the caller's own approved shares that match the filter", async () => {
    mocks.count.mockResolvedValue(73);

    await expect(countMyApprovedShares({ minCents: 100 })).resolves.toBe(73);
    expect(mocks.count).toHaveBeenCalledWith({
      where: {
        membership: { userId: "u-sam" },
        shift: { status: "APPROVED" },
        amountCents: { gte: 100 },
      },
    });
  });

  it("does not count when the user is signed out", async () => {
    mocks.requireUser.mockRejectedValue(new Error("NEXT_REDIRECT /"));

    await expect(countMyApprovedShares({})).rejects.toThrow("NEXT_REDIRECT /");
    expect(mocks.count).not.toHaveBeenCalled();
  });
});

describe("listMyApprovedShares checks its page argument (#74 security review Low 2)", () => {
  beforeEach(() => {
    mocks.requireUser.mockResolvedValue({ id: "u-sam", name: "Sam", email: null });
    mocks.findMany.mockResolvedValue([]);
  });

  it.each([0, -1, 1.5, Number.NaN, 10_001])("reads page 1 for page %s", async (page) => {
    await listMyApprovedShares({}, page);

    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 0, take: 50 }));
  });

  it("still reads the last allowed page, 10000", async () => {
    await listMyApprovedShares({}, 10_000);

    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 9_999 * 50, take: 50 }),
    );
  });
});
