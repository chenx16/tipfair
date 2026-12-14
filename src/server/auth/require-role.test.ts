// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotSignedInError } from "./role-guard";
import { requireRole } from "./require-role";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  findFirst: vi.fn(),
}));

vi.mock("./auth", () => ({ auth: mocks.auth }));
vi.mock("../prisma", () => ({
  getPrisma: () => ({ membership: { findFirst: mocks.findFirst } }),
}));

const MEMBERSHIP = { id: "m-1", userId: "u-1", venueId: "venue-a", role: "MANAGER" };

beforeEach(() => {
  mocks.auth.mockReset();
  mocks.findFirst.mockReset();
});

describe("requireRole wiring (#18 AC2)", () => {
  it("reads the Auth.js session and looks up the active membership in a venue that is not deleted", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "u-1" }, expires: "2027-01-01" });
    mocks.findFirst.mockResolvedValue(MEMBERSHIP);

    await expect(requireRole("venue-a", ["MANAGER"])).resolves.toEqual(MEMBERSHIP);
    expect(mocks.findFirst).toHaveBeenCalledWith({
      where: { userId: "u-1", venueId: "venue-a", removedAt: null, venue: { archivedAt: null } },
    });
  });

  it("treats a missing session as signed out", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(requireRole("venue-a", ["MANAGER"])).rejects.toThrow(NotSignedInError);
    expect(mocks.findFirst).not.toHaveBeenCalled();
  });
});
