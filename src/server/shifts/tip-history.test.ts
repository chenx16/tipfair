// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listMyTipHistory } from "./tip-history";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  findMany: vi.fn(),
}));

vi.mock("../auth/current-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("../prisma", () => ({
  getPrisma: () => ({ shiftShare: { findMany: mocks.findMany } }),
}));

const CAFE = { id: "v-cafe", name: "Demo Café" };
const BAR = { id: "v-bar", name: "Corner Bar" };

function share(date: string, amountCents: number, venue = CAFE): object {
  return { amountCents, shift: { date: new Date(`${date}T00:00:00.000Z`), venue } };
}

beforeEach(() => {
  mocks.requireUser.mockReset();
  mocks.findMany.mockReset();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-12T15:00:00.000Z")); // Sat Dec 12, 2026
});

afterEach(() => {
  vi.useRealTimers();
});

describe("listMyTipHistory (#30 AC2)", () => {
  it("reads only the signed-in user's shares on APPROVED shifts within the shown periods", async () => {
    mocks.requireUser.mockResolvedValue({ id: "u-sam", name: "Sam", email: null });
    mocks.findMany.mockResolvedValue([]);

    await listMyTipHistory();

    expect(mocks.findMany).toHaveBeenCalledWith({
      where: {
        membership: { userId: "u-sam" },
        shift: {
          status: "APPROVED",
          // From the oldest month (Jan 1) up to, not including, the end of the current
          // periods: next Monday is Dec 14, next month Jan 1, 2027, so the later one.
          date: {
            gte: new Date("2026-01-01T00:00:00.000Z"),
            lt: new Date("2027-01-01T00:00:00.000Z"),
          },
        },
      },
      select: {
        amountCents: true,
        shift: { select: { date: true, venue: { select: { id: true, name: true } } } },
      },
    });
  });

  it("totals the shares by week and by month, one row per venue, in integer cents (#70 AC2)", async () => {
    mocks.requireUser.mockResolvedValue({ id: "u-sam", name: "Sam", email: null });
    mocks.findMany.mockResolvedValue([
      share("2026-12-07", 7500), // this week, café
      share("2026-12-12", 2501, BAR), // this week, bar
      share("2026-12-08", 1), // this week, café
      share("2026-11-30", 1000), // last week, last month, café
    ]);

    const history = await listMyTipHistory();

    expect(history.weekly).toEqual([
      {
        start: "2026-12-07",
        label: "Week of Dec 7, 2026",
        venueId: "v-bar",
        venueName: "Corner Bar",
        totalCents: 2501,
      },
      {
        start: "2026-12-07",
        label: "Week of Dec 7, 2026",
        venueId: "v-cafe",
        venueName: "Demo Café",
        totalCents: 7501,
      },
      {
        start: "2026-11-30",
        label: "Week of Nov 30, 2026",
        venueId: "v-cafe",
        venueName: "Demo Café",
        totalCents: 1000,
      },
    ]);
    expect(history.monthly.map((m) => [m.start, m.venueName, m.totalCents])).toEqual([
      ["2026-12-01", "Corner Bar", 2501],
      ["2026-12-01", "Demo Café", 7501],
      ["2026-11-01", "Demo Café", 1000],
    ]);
  });

  it("does not query when the user is signed out (requireUser redirects)", async () => {
    mocks.requireUser.mockRejectedValue(new Error("NEXT_REDIRECT /"));

    await expect(listMyTipHistory()).rejects.toThrow("NEXT_REDIRECT /");
    expect(mocks.findMany).not.toHaveBeenCalled();
  });
});
