// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotSignedInError } from "./role-guard";
import { requireRole } from "./require-role";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  findUnique: vi.fn(),
}));

vi.mock("./auth", () => ({ auth: mocks.auth }));
vi.mock("../prisma", () => ({
  getPrisma: () => ({ membership: { findUnique: mocks.findUnique } }),
}));

const MEMBERSHIP = { id: "m-1", userId: "u-1", venueId: "venue-a", role: "MANAGER" };

beforeEach(() => {
  mocks.auth.mockReset();
  mocks.findUnique.mockReset();
});

describe("requireRole wiring (#18 AC2)", () => {
  it("reads the Auth.js session and looks up the membership by user and venue", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "u-1" }, expires: "2027-01-01" });
    mocks.findUnique.mockResolvedValue(MEMBERSHIP);

    await expect(requireRole("venue-a", ["MANAGER"])).resolves.toEqual(MEMBERSHIP);
    expect(mocks.findUnique).toHaveBeenCalledWith({
      where: { userId_venueId: { userId: "u-1", venueId: "venue-a" } },
    });
  });

  it("treats a missing session as signed out", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(requireRole("venue-a", ["MANAGER"])).rejects.toThrow(NotSignedInError);
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });
});
