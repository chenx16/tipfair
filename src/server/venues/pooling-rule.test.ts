// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, NotSignedInError } from "../auth/role-guard";
import { loadPoolingRuleType } from "./pooling-rule";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  findUnique: vi.fn(),
}));

vi.mock("../auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("../prisma", () => ({
  getPrisma: () => ({ poolingRule: { findUnique: mocks.findUnique } }),
}));

beforeEach(() => {
  mocks.requireRole.mockReset();
  mocks.findUnique.mockReset();
  mocks.requireRole.mockResolvedValue({ userId: "u-mgr", venueId: "venue-a", role: "MANAGER" });
});

describe("loadPoolingRuleType (#26 AC3: the rule is saved per venue)", () => {
  it("returns the type saved for the caller's venue", async () => {
    mocks.findUnique.mockResolvedValue({ type: "HOURS" });

    await expect(loadPoolingRuleType("venue-a")).resolves.toBe("HOURS");
    expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER", "MANAGER"]);
    expect(mocks.findUnique).toHaveBeenCalledWith({
      where: { venueId: "venue-a" },
      select: { type: true },
    });
  });

  it("falls back to HOURS_X_POINTS when the venue has no saved rule", async () => {
    mocks.findUnique.mockResolvedValue(null);

    await expect(loadPoolingRuleType("venue-a")).resolves.toBe("HOURS_X_POINTS");
  });

  it.each([new ForbiddenError(), new NotSignedInError()])(
    "reads nothing when the guard refuses (%s)",
    async (error) => {
      mocks.requireRole.mockRejectedValue(error);

      await expect(loadPoolingRuleType("venue-b")).rejects.toBe(error);
      expect(mocks.findUnique).not.toHaveBeenCalled();
    },
  );
});
