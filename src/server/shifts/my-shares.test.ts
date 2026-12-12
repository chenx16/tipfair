// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { listMyApprovedShares } from "./my-shares";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  findMany: vi.fn(),
}));

vi.mock("../auth/current-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("../prisma", () => ({
  getPrisma: () => ({ shiftShare: { findMany: mocks.findMany } }),
}));

beforeEach(() => {
  mocks.requireUser.mockReset();
  mocks.findMany.mockReset();
});

describe("listMyApprovedShares (#24 AC4)", () => {
  it("lists only the signed-in user's own shares on APPROVED shifts", async () => {
    mocks.requireUser.mockResolvedValue({ id: "u-sam", name: "Sam", email: null });
    mocks.findMany.mockResolvedValue([
      {
        amountCents: 7500,
        leftoverCents: 1,
        shift: {
          id: "shift-1",
          date: new Date("2026-12-11T00:00:00.000Z"),
          venue: { name: "Demo Café" },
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
