// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { MembershipRole } from "../generated/prisma/enums";
import { ForbiddenError, createRequireRole } from "./role-guard";

interface FakeMembership {
  id: string;
  userId: string;
  venueId: string;
  role: MembershipRole;
}

const VENUE_A = "venue-a";

const MEMBERSHIPS: FakeMembership[] = [
  { id: "m-owner", userId: "u-owner", venueId: VENUE_A, role: "OWNER" },
  { id: "m-manager", userId: "u-manager", venueId: VENUE_A, role: "MANAGER" },
  { id: "m-staff", userId: "u-staff", venueId: VENUE_A, role: "STAFF" },
];

/** A guard whose session belongs to `userId` (null = signed out), over the fake memberships. */
function guardFor(userId: string | null) {
  const findMembership = vi.fn(
    async (uid: string, venueId: string) =>
      MEMBERSHIPS.find((m) => m.userId === uid && m.venueId === venueId) ?? null,
  );
  const requireRole = createRequireRole<FakeMembership>({
    getSessionUserId: async () => userId,
    findMembership,
  });
  return { requireRole, findMembership };
}

describe("requireRole returns the membership or throws (#18 AC2)", () => {
  it("returns the membership when the role is allowed", async () => {
    const { requireRole } = guardFor("u-manager");

    await expect(requireRole(VENUE_A, ["MANAGER"])).resolves.toEqual(MEMBERSHIPS[1]);
  });

  it("allows any role in the list", async () => {
    const { requireRole } = guardFor("u-owner");

    await expect(requireRole(VENUE_A, ["OWNER", "MANAGER"])).resolves.toMatchObject({
      id: "m-owner",
    });
  });

  it("rejects an OWNER from a MANAGER-only check (exact list, no hierarchy)", async () => {
    const { requireRole } = guardFor("u-owner");

    await expect(requireRole(VENUE_A, ["MANAGER"])).rejects.toThrow(ForbiddenError);
  });

  it.each([
    ["an empty venueId", "", ["MANAGER"]],
    ["a venueId with unsafe characters", "venue-a' OR 1=1", ["MANAGER"]],
    ["an overlong venueId", "v".repeat(65), ["MANAGER"]],
    ["an empty role list", VENUE_A, []],
    ["an unknown role", VENUE_A, ["ADMIN"]],
  ])("rejects %s without looking up a membership", async (_label, venueId, roles) => {
    const { requireRole, findMembership } = guardFor("u-manager");

    await expect(requireRole(venueId, roles as MembershipRole[])).rejects.toThrow(ForbiddenError);
    expect(findMembership).not.toHaveBeenCalled();
  });
});
