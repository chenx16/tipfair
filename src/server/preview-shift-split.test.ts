// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, NotSignedInError } from "./auth/role-guard";
import { previewShiftSplit } from "./preview-shift-split";
import type { RosterMember } from "./shifts/shift-roster";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  listShiftRoster: vi.fn(),
}));

vi.mock("./auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("./shifts/shift-roster", () => ({ listShiftRoster: mocks.listShiftRoster }));

const ROSTER: RosterMember[] = [
  { membershipId: "m-sam", name: "Sam Server", staffRoleName: "Server", points: 1 },
  { membershipId: "m-sky", name: "Sky Server", staffRoleName: "Server", points: 1 },
  { membershipId: "m-ben", name: "Ben Busser", staffRoleName: "Busser", points: 0.5 },
];

interface Row {
  membershipId: string;
  hours: string;
}

function shiftForm(total: string, rows: Row[], venueId = "venue-a"): FormData {
  const formData = new FormData();
  formData.set("venueId", venueId);
  formData.set("date", "2026-12-11");
  formData.set("total", total);
  rows.forEach(({ membershipId, hours }, i) => {
    formData.set(`entries.${i}.membershipId`, membershipId);
    formData.set(`entries.${i}.hours`, hours);
  });
  return formData;
}

async function preview(total: string, rows: Row[], venueId?: string) {
  return previewShiftSplit({ status: "idle" }, shiftForm(total, rows, venueId));
}

beforeEach(() => {
  mocks.requireRole.mockReset();
  mocks.listShiftRoster.mockReset();
  mocks.requireRole.mockResolvedValue({ userId: "u-mgr", venueId: "venue-a", role: "MANAGER" });
  mocks.listShiftRoster.mockResolvedValue(ROSTER);
});

describe("previewShiftSplit (#24 AC2)", () => {
  describe("valid shifts", () => {
    it("splits by hours × the roster's role points and names rows from the roster", async () => {
      const state = await preview("100.00", [
        { membershipId: "m-sam", hours: "6" },
        { membershipId: "m-ben", hours: "4" },
      ]);

      expect(state).toEqual({
        status: "ok",
        values: expect.any(Object),
        totalCents: 10000,
        rows: [
          {
            membershipId: "m-sam",
            name: "Sam Server",
            role: "STAFF",
            hours: 6,
            points: 1,
            cents: 7500,
          },
          {
            membershipId: "m-ben",
            name: "Ben Busser",
            role: "STAFF",
            hours: 4,
            points: 0.5,
            cents: 2500,
          },
        ],
      });
    });

    it("checks OWNER or MANAGER of the submitted venue first, then loads that venue's roster", async () => {
      await preview("10", [{ membershipId: "m-sam", hours: "1" }]);

      expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER", "MANAGER"]);
      expect(mocks.listShiftRoster).toHaveBeenCalledWith("venue-a");
    });

    it("echoes the submitted values so the form can re-fill", async () => {
      const state = await preview(" 50 ", [{ membershipId: "m-sam", hours: "3" }]);

      expect(state.status).toBe("ok");
      if (state.status === "idle") return;
      expect(state.values).toEqual({
        venueId: "venue-a",
        date: "2026-12-11",
        total: " 50 ",
        entries: [{ membershipId: "m-sam", hours: "3" }],
      });
    });
  });

  describe("access (#24 AC5)", () => {
    it.each([
      { name: "a STAFF member", error: new ForbiddenError() },
      { name: "a member of another venue", error: new ForbiddenError() },
      { name: "a signed-out user", error: new NotSignedInError() },
    ])("refuses $name with a generic error and reads no roster", async ({ error }) => {
      mocks.requireRole.mockRejectedValue(error);

      const state = await preview("10", [{ membershipId: "m-sam", hours: "1" }]);

      expect(state).toMatchObject({
        status: "invalid",
        fieldErrors: {},
        formError: expect.stringMatching(/sign in|can't manage shifts/i),
      });
      expect(mocks.listShiftRoster).not.toHaveBeenCalled();
    });
  });

  describe("invalid input", () => {
    it("returns field-level errors and no rows for bad fields", async () => {
      const state = await preview("abc", [
        { membershipId: "m-sam", hours: "6" },
        { membershipId: "", hours: "" },
      ]);

      expect(state.status).toBe("invalid");
      if (state.status !== "invalid") return;
      expect(Object.keys(state.fieldErrors).sort()).toEqual([
        "entries.1.hours",
        "entries.1.membershipId",
        "total",
      ]);
      expect(state).not.toHaveProperty("rows");
    });

    it("rejects a member who is not on this venue's roster (IDOR)", async () => {
      const state = await preview("100", [
        { membershipId: "m-sam", hours: "6" },
        { membershipId: "m-from-venue-b", hours: "4" },
      ]);

      expect(state).toMatchObject({
        status: "invalid",
        formError: "Pick each staff member from this venue's staff list",
      });
    });

    it("returns a form error when every weight is zero but the total is positive", async () => {
      const state = await preview("100", [{ membershipId: "m-sam", hours: "0" }]);

      expect(state).toMatchObject({
        status: "invalid",
        formError: expect.stringMatching(/weight/i),
      });
    });
  });
});
