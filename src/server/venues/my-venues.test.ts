// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { listMyVenues } from "./my-venues";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  findMany: vi.fn(),
}));

vi.mock("../auth/current-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("../prisma", () => ({
  getPrisma: () => ({ membership: { findMany: mocks.findMany } }),
}));

beforeEach(() => {
  mocks.requireUser.mockReset();
  mocks.findMany.mockReset();
});

describe("listMyVenues (#18 AC4)", () => {
  it("lists only the signed-in user's memberships with venue names", async () => {
    mocks.requireUser.mockResolvedValue({ id: "u-1", name: "Ana", email: null });
    mocks.findMany.mockResolvedValue([
      { venueId: "v-1", role: "OWNER", venue: { name: "Corner Café" } },
    ]);

    await expect(listMyVenues()).resolves.toEqual([
      { venueId: "v-1", venueName: "Corner Café", role: "OWNER" },
    ]);
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "u-1", removedAt: null, venue: { archivedAt: null } },
      }),
    );
  });

  it("does not query when the user is signed out (requireUser redirects)", async () => {
    mocks.requireUser.mockRejectedValue(new Error("NEXT_REDIRECT /"));

    await expect(listMyVenues()).rejects.toThrow("NEXT_REDIRECT /");
    expect(mocks.findMany).not.toHaveBeenCalled();
  });
});
