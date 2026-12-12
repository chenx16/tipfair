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

function share(date: string, amountCents: number): object {
  return { amountCents, shift: { date: new Date(`${date}T00:00:00.000Z`) } };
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
      select: { amountCents: true, shift: { select: { date: true } } },
    });
  });

  it("totals the shares by week and by month across venues, in integer cents", async () => {
    mocks.requireUser.mockResolvedValue({ id: "u-sam", name: "Sam", email: null });
    mocks.findMany.mockResolvedValue([
      share("2026-12-07", 7500), // this week, venue A
      share("2026-12-12", 2501), // this week, venue B
      share("2026-11-30", 1000), // last week, last month
    ]);

    const history = await listMyTipHistory();

    expect(history.weekly).toHaveLength(12);
    expect(history.weekly[0]).toEqual({
      start: "2026-12-07",
      label: "Week of Dec 7, 2026",
      totalCents: 10001,
    });
    expect(history.weekly[1].totalCents).toBe(1000);
    expect(history.monthly).toHaveLength(12);
    expect(history.monthly[0]).toEqual({
      start: "2026-12-01",
      label: "December 2026",
      totalCents: 10001,
    });
    expect(history.monthly[1].totalCents).toBe(1000);
    expect(history.monthly[2].totalCents).toBe(0); // AC3: empty month
  });

  it("does not query when the user is signed out (requireUser redirects)", async () => {
    mocks.requireUser.mockRejectedValue(new Error("NEXT_REDIRECT /"));

    await expect(listMyTipHistory()).rejects.toThrow("NEXT_REDIRECT /");
    expect(mocks.findMany).not.toHaveBeenCalled();
  });
});
