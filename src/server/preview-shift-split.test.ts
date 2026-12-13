// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, NotSignedInError } from "./auth/role-guard";
import { previewShiftSplit } from "./preview-shift-split";
import { TIP_POOL_EXCLUSION_MESSAGE } from "@/lib/split/tip-pool-rule";
import type { RosterMember } from "./shifts/shift-roster";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  listShiftRoster: vi.fn(),
  loadPoolingRuleType: vi.fn(),
  loadSetAside: vi.fn(),
}));

vi.mock("./auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("./shifts/shift-roster", () => ({ listShiftRoster: mocks.listShiftRoster }));
vi.mock("./venues/pooling-rule", () => ({ loadPoolingRuleType: mocks.loadPoolingRuleType }));
// The venue's set-aside (#32); none unless a test sets one.
vi.mock("./venues/set-aside", () => ({ loadSetAside: mocks.loadSetAside }));

const ROSTER: RosterMember[] = [
  {
    membershipId: "m-sam",
    role: "STAFF",
    name: "Sam Server",
    staffRoleId: "sr-server",
    staffRoleName: "Server",
    points: 1,
    supervisor: false,
  },
  {
    membershipId: "m-sky",
    role: "STAFF",
    name: "Sky Server",
    staffRoleId: "sr-server",
    staffRoleName: "Server",
    points: 1,
    supervisor: false,
  },
  {
    membershipId: "m-ben",
    role: "STAFF",
    name: "Ben Busser",
    staffRoleId: "sr-busser",
    staffRoleName: "Busser",
    points: 0.5,
    supervisor: false,
  },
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
  mocks.loadSetAside.mockReset();
  mocks.loadSetAside.mockResolvedValue(null);
  mocks.requireRole.mockResolvedValue({ userId: "u-mgr", venueId: "venue-a", role: "MANAGER" });
  mocks.listShiftRoster.mockResolvedValue(ROSTER);
  mocks.loadPoolingRuleType.mockReset();
  mocks.loadPoolingRuleType.mockResolvedValue("HOURS_X_POINTS");
});

describe("previewShiftSplit uses the venue's saved pooling rule (#26 AC3)", () => {
  it("splits by hours only when the venue's rule is HOURS", async () => {
    mocks.loadPoolingRuleType.mockResolvedValue("HOURS");

    const state = await preview("100.00", [
      { membershipId: "m-sam", hours: "6" },
      { membershipId: "m-ben", hours: "4" },
    ]);

    expect(mocks.loadPoolingRuleType).toHaveBeenCalledWith("venue-a");
    expect(state.status).toBe("ok");
    if (state.status !== "ok") return;
    expect(state.rows.map(({ points, cents }) => ({ points, cents }))).toEqual([
      { points: 1, cents: 6000 },
      { points: 1, cents: 4000 },
    ]);
  });

  it("splits by role points when the venue's rule is POINTS", async () => {
    mocks.loadPoolingRuleType.mockResolvedValue("POINTS");

    const state = await preview("100.00", [
      { membershipId: "m-sam", hours: "6" },
      { membershipId: "m-ben", hours: "4" },
    ]);

    expect(state.status === "ok" && state.rows.map((r) => r.cents)).toEqual([6667, 3333]);
  });

  it("returns the rule it used, so approve can check it has not changed (#26 review)", async () => {
    mocks.loadPoolingRuleType.mockResolvedValue("POINTS");

    const state = await preview("100.00", [{ membershipId: "m-sam", hours: "6" }]);

    expect(state.status === "ok" && state.ruleType).toBe("POINTS");
  });
});

describe("previewShiftSplit issues an approval key (#46)", () => {
  it("returns a fresh random approval key with each preview", async () => {
    const rows = [{ membershipId: "m-sam", hours: "6" }];
    const first = await preview("100.00", rows);
    const second = await preview("100.00", rows);

    const key = first.status === "ok" ? first.approvalKey : undefined;
    expect(key).toMatch(/^[A-Za-z0-9_-]{43}$/); // 32 random bytes, base64url
    expect(second.status === "ok" && second.approvalKey).not.toBe(key);
  });

  it("gives no approval key when the preview is refused", async () => {
    const state = await preview("abc", [{ membershipId: "m-sam", hours: "6" }]);

    expect(state.status).toBe("invalid");
    expect("approvalKey" in state).toBe(false);
  });
});

describe("previewShiftSplit returns the fingerprint approve checks (#61 AC1)", () => {
  it("returns the fingerprint of the previewed rows", async () => {
    const state = await preview("100.00", [
      { membershipId: "m-sam", hours: "6" },
      { membershipId: "m-ben", hours: "4" },
    ]);

    expect(state.status === "ok" && state.preview).toBe("m-sam:1:7500|m-ben:0.5:2500");
  });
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
        ruleType: "HOURS_X_POINTS",
        preview: "m-sam:1:7500|m-ben:0.5:2500",
        approvalKey: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
        rows: [
          {
            membershipId: "m-sam",
            name: "Sam Server",
            role: "STAFF",
            hours: 6,
            points: 1,
            cents: 7500,
            leftoverCents: 0,
          },
          {
            membershipId: "m-ben",
            name: "Ben Busser",
            role: "STAFF",
            hours: 4,
            points: 0.5,
            cents: 2500,
            leftoverCents: 0,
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

describe("previewShiftSplit refuses managers and supervisors (#27)", () => {
  it.each([
    { name: "a supervisor", change: { supervisor: true } },
    { name: "a MANAGER", change: { role: "MANAGER" as const } },
  ])("shows the tip-pool message instead of a table for $name", async ({ change }) => {
    mocks.listShiftRoster.mockResolvedValue([ROSTER[0], { ...ROSTER[2], ...change }]);

    const state = await preview("100.00", [
      { membershipId: "m-sam", hours: "6" },
      { membershipId: "m-ben", hours: "4" },
    ]);

    expect(state).toMatchObject({ status: "invalid", formError: TIP_POOL_EXCLUSION_MESSAGE });
  });
});

describe("previewShiftSplit with the venue's set-aside (#32)", () => {
  it("splits with the set-aside and returns it with the preview", async () => {
    mocks.requireRole.mockResolvedValue({ userId: "u-mgr", venueId: "venue-a", role: "MANAGER" });
    mocks.listShiftRoster.mockResolvedValue(ROSTER);
    mocks.loadPoolingRuleType.mockResolvedValue("HOURS");
    mocks.loadSetAside.mockResolvedValue({
      staffRoleId: "sr-busser",
      staffRoleName: "Busser",
      percent: 10,
    });
    const form = new FormData();
    form.set("venueId", "venue-a");
    form.set("date", "2026-12-11");
    form.set("total", "100.00");
    form.set("entries.0.membershipId", "m-sam");
    form.set("entries.0.hours", "5");
    form.set("entries.1.membershipId", "m-ben");
    form.set("entries.1.hours", "5");

    const state = await previewShiftSplit({ status: "idle" }, form);

    expect(state.status === "ok" && state.rows.map((row) => row.cents)).toEqual([9000, 1000]);
    expect(state).toMatchObject({
      setAside: { staffRoleName: "Busser", percent: 10, cents: 1000, membershipIds: ["m-ben"] },
      preview: "m-sam:1:9000|m-ben:1:1000|set-aside:10:m-ben",
    });
    expect(mocks.loadSetAside).toHaveBeenCalledWith("venue-a");
  });
});
