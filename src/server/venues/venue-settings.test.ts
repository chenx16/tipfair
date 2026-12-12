// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Decimal } from "../generated/prisma/internal/prismaNamespace";
import { ForbiddenError, NotSignedInError } from "../auth/role-guard";
import { getVenueSettingsPage } from "./venue-settings";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  venueFindUnique: vi.fn(),
}));

vi.mock("../auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("../prisma", () => ({
  getPrisma: () => ({ venue: { findUnique: mocks.venueFindUnique } }),
}));

const OWNER = { id: "m-owner", userId: "u-owner", venueId: "venue-a", role: "OWNER" };
const MANAGER = { id: "m-marco", userId: "u-marco", venueId: "venue-a", role: "MANAGER" };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireRole.mockResolvedValue(OWNER);
  mocks.venueFindUnique.mockResolvedValue({
    name: "Corner Café",
    poolingRule: { type: "POINTS" },
    staffRoles: [
      { id: "sr-server", name: "Server", points: new Decimal("1.00"), isSupervisor: false },
      { id: "sr-busser", name: "Busser", points: new Decimal("0.50"), isSupervisor: true },
    ],
  });
});

describe("getVenueSettingsPage (#26 settings page)", () => {
  it("gives the OWNER the rule and roles of their venue, editable", async () => {
    await expect(getVenueSettingsPage("venue-a")).resolves.toEqual({
      status: "ok",
      data: {
        venueId: "venue-a",
        venueName: "Corner Café",
        canEdit: true,
        ruleType: "POINTS",
        staffRoles: [
          { id: "sr-server", name: "Server", points: "1", isSupervisor: false },
          { id: "sr-busser", name: "Busser", points: "0.5", isSupervisor: true },
        ],
        setAside: null,
      },
    });
    expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER", "MANAGER"]);
    expect(mocks.venueFindUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "venue-a" } }),
    );
  });

  it("gives a MANAGER the same data, read-only", async () => {
    mocks.requireRole.mockResolvedValue(MANAGER);

    const page = await getVenueSettingsPage("venue-a");

    expect(page.status === "ok" && page.data.canEdit).toBe(false);
  });

  it("shows the default rule when the venue has none saved", async () => {
    mocks.venueFindUnique.mockResolvedValue({ name: "New Bar", poolingRule: null, staffRoles: [] });

    const page = await getVenueSettingsPage("venue-a");

    expect(page.status === "ok" && page.data.ruleType).toBe("HOURS_X_POINTS");
  });

  it.each([
    ["a STAFF member", new ForbiddenError()],
    ["someone from another venue", new ForbiddenError()],
    ["a signed-out user", new NotSignedInError()],
  ])("returns forbidden and no data for %s", async (_who, error) => {
    mocks.requireRole.mockRejectedValue(error);

    await expect(getVenueSettingsPage("venue-a")).resolves.toEqual({ status: "forbidden" });
    expect(mocks.venueFindUnique).not.toHaveBeenCalled();
  });

  it("rethrows unexpected errors", async () => {
    mocks.requireRole.mockRejectedValue(new Error("db down"));

    await expect(getVenueSettingsPage("venue-a")).rejects.toThrow("db down");
  });
});

describe("getVenueSettingsPage shows the set-aside (#32)", () => {
  it("includes the saved set-aside role and percent", async () => {
    mocks.venueFindUnique.mockResolvedValue({
      name: "Corner Café",
      poolingRule: {
        type: "HOURS_X_POINTS",
        setAsidePercent: 10,
        setAsideStaffRole: { id: "sr-server", name: "Server" },
      },
      staffRoles: [],
    });

    const page = await getVenueSettingsPage("venue-a");

    expect(page.status === "ok" && page.data.setAside).toEqual({
      staffRoleId: "sr-server",
      staffRoleName: "Server",
      percent: 10,
    });
  });
});

describe("getVenueSettingsPage ignores a supervisor set-aside (#32 security review Low 3)", () => {
  it("shows no set-aside when its role is now a supervisor (it no longer applies)", async () => {
    mocks.venueFindUnique.mockResolvedValue({
      name: "Corner Café",
      poolingRule: {
        type: "HOURS_X_POINTS",
        setAsidePercent: 10,
        setAsideStaffRole: { id: "sr-lead", name: "Shift lead", isSupervisor: true },
      },
      staffRoles: [],
    });

    const page = await getVenueSettingsPage("venue-a");

    expect(page.status === "ok" && page.data.setAside).toBeNull();
  });
});
