// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, NotSignedInError } from "../auth/role-guard";
import { approveShift } from "./approve-shift";
import { TIP_POOL_EXCLUSION_MESSAGE } from "@/lib/split/tip-pool-rule";
import type { RosterMember } from "./shift-roster";
import { computeShiftSplit, previewFingerprint, splitShift } from "./shift-split";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  listShiftRoster: vi.fn(),
  createShift: vi.fn(),
  loadPoolingRuleType: vi.fn(),
  lockVenue: vi.fn(),
  readSetAside: vi.fn(),
}));

// The transaction client approve gets (#61 AC2): it locks the venue row, reads and saves.
const TX = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  shift: { create: vi.fn(), findUnique: vi.fn() },
  membership: { findUnique: vi.fn() },
}));

vi.mock("../auth/require-role", () => ({ requireRole: mocks.requireRole }));
// Approve reads the roster and rule inside its transaction (#61 AC2).
vi.mock("./shift-roster", () => ({ readShiftRoster: mocks.listShiftRoster }));
vi.mock("../venues/pooling-rule", () => ({ readPoolingRuleType: mocks.loadPoolingRuleType }));
// The venue's set-aside, read in the transaction (#32); none unless a test sets one.
vi.mock("../venues/set-aside", () => ({ readSetAside: mocks.readSetAside }));
vi.mock("../prisma", () => ({
  getPrisma: () => ({
    $transaction: (fn: (tx: typeof TX) => Promise<unknown>) => fn(TX),
  }),
}));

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
    membershipId: "m-ben",
    role: "STAFF",
    name: "Ben Busser",
    staffRoleId: "sr-busser",
    staffRoleName: "Busser",
    points: 0.5,
    supervisor: false,
  },
];

/** The approval key the preview issued (#46): 32 random bytes as base64url. */
const KEY = "k".repeat(43); // a fixed, obviously fake key
/** The date every test form submits, as Prisma returns it. */
const SUBMITTED_DATE = new Date("2026-12-11T00:00:00.000Z");
/** Prisma returns hours as a Decimal; the approve code only needs toNumber(). */
function hours(value: number): { toNumber: () => number } {
  return { toNumber: () => value };
}
/** The shift a first approve of SAM_AND_BEN saved, as the key lookup returns it (#46). */
const SAVED_SHIFT = {
  id: "shift-1",
  venueId: "venue-a",
  date: SUBMITTED_DATE,
  totalCents: 10000,
  entries: [
    { membershipId: "m-ben", hours: hours(4) },
    { membershipId: "m-sam", hours: hours(6) },
  ],
};

interface Row {
  membershipId: string;
  hours: string;
}

const SAM_AND_BEN: Row[] = [
  { membershipId: "m-sam", hours: "6" },
  { membershipId: "m-ben", hours: "4" },
];

/**
 * The fingerprint a preview of these rows would have returned (#61), from the test roster.
 * Inputs the split refuses get a well-formed placeholder, so the refusal under test still shows.
 */
function previewedFingerprint(total: string, rows: Row[], ruleType: string): string {
  try {
    const split = computeShiftSplit(
      ROSTER,
      {
        totalCents: Math.round(Number(total) * 100),
        entries: rows.map(({ membershipId, hours }) => ({ membershipId, hours: Number(hours) })),
      },
      ruleType === "HOURS" || ruleType === "POINTS" ? ruleType : "HOURS_X_POINTS",
    );
    return previewFingerprint(split);
  } catch {
    return "not-previewable";
  }
}

function shiftForm(
  total: string,
  rows: Row[],
  venueId = "venue-a",
  ruleType = "HOURS_X_POINTS",
  preview = previewedFingerprint(total, rows, ruleType),
  approvalKey: string | null = KEY,
): FormData {
  const formData = new FormData();
  // The key the preview issued; approve saves it so a replay saves nothing (#46).
  if (approvalKey !== null) formData.set("approvalKey", approvalKey);
  formData.set("venueId", venueId);
  // The rule the manager previewed under (#26 security review Medium).
  formData.set("ruleType", ruleType);
  // The split the manager previewed (#61).
  formData.set("preview", preview);
  formData.set("date", "2026-12-11");
  formData.set("total", total);
  rows.forEach(({ membershipId, hours }, i) => {
    formData.set(`entries.${i}.membershipId`, membershipId);
    formData.set(`entries.${i}.hours`, hours);
  });
  return formData;
}

function approve(total = "100.00", rows: Row[] = SAM_AND_BEN, venueId?: string) {
  return approveShift({ status: "idle" }, shiftForm(total, rows, venueId));
}

beforeEach(() => {
  mocks.requireRole.mockReset();
  mocks.listShiftRoster.mockReset();
  mocks.createShift.mockReset();
  mocks.requireRole.mockResolvedValue({
    id: "mem-mgr",
    userId: "u-mgr",
    venueId: "venue-a",
    role: "MANAGER",
  });
  mocks.listShiftRoster.mockResolvedValue(ROSTER);
  mocks.createShift.mockResolvedValue({ id: "shift-1" });
  mocks.loadPoolingRuleType.mockReset();
  mocks.loadPoolingRuleType.mockResolvedValue("HOURS_X_POINTS");
  mocks.readSetAside.mockReset();
  mocks.readSetAside.mockResolvedValue(null);
  mocks.lockVenue.mockReset();
  mocks.lockVenue.mockResolvedValue([{ id: "venue-a" }]);
  TX.$queryRaw = mocks.lockVenue;
  TX.shift.create = mocks.createShift;
  TX.membership.findUnique.mockReset();
  TX.membership.findUnique.mockResolvedValue({ role: "MANAGER" });
  TX.shift.findUnique.mockReset();
  TX.shift.findUnique.mockResolvedValue(null); // no shift has used this key yet
});

describe("approveShift uses the venue's saved pooling rule (#26 AC3)", () => {
  it("saves shares and the points the rule used when the venue's rule is HOURS", async () => {
    mocks.loadPoolingRuleType.mockResolvedValue("HOURS");

    await approveShift({ status: "idle" }, shiftForm("100.00", SAM_AND_BEN, "venue-a", "HOURS"));

    expect(mocks.loadPoolingRuleType).toHaveBeenCalledWith(TX, "venue-a");
    const { entries, shares } = mocks.createShift.mock.calls[0][0].data;
    expect(entries.create).toEqual([
      { membershipId: "m-sam", hours: 6, points: 1, inSetAside: false },
      { membershipId: "m-ben", hours: 4, points: 1, inSetAside: false },
    ]);
    expect(shares.create).toEqual([
      { membershipId: "m-sam", amountCents: 6000, leftoverCents: 0 },
      { membershipId: "m-ben", amountCents: 4000, leftoverCents: 0 },
    ]);
  });

  it("records on the shift which rule split it (#29 AC2)", async () => {
    mocks.loadPoolingRuleType.mockResolvedValue("HOURS");

    await approveShift({ status: "idle" }, shiftForm("100.00", SAM_AND_BEN, "venue-a", "HOURS"));

    expect(mocks.createShift.mock.calls[0][0].data.ruleType).toBe("HOURS");
  });
});

describe("approveShift access (#24 AC5)", () => {
  it("checks OWNER or MANAGER of the submitted venue before anything else", async () => {
    await approve();

    expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER", "MANAGER"]);
    expect(mocks.requireRole.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.listShiftRoster.mock.invocationCallOrder[0],
    );
  });

  it.each([
    { name: "a STAFF member", error: new ForbiddenError(), message: /can't manage shifts/ },
    { name: "a member of another venue", error: new ForbiddenError(), message: /can't manage/ },
    { name: "a signed-out user", error: new NotSignedInError(), message: /sign in/i },
  ])("refuses $name and saves nothing", async ({ error, message }) => {
    mocks.requireRole.mockRejectedValue(error);

    const state = await approve();

    expect(state).toEqual({ status: "error", message: expect.stringMatching(message) });
    expect(mocks.listShiftRoster).not.toHaveBeenCalled();
    expect(mocks.createShift).not.toHaveBeenCalled();
  });

  it("refuses a staff member from another venue (IDOR) and saves nothing", async () => {
    const state = await approve("100", [
      { membershipId: "m-sam", hours: "6" },
      { membershipId: "m-venue-b", hours: "4" },
    ]);

    expect(state).toEqual({
      status: "error",
      message: "Pick each staff member from this venue's staff list",
    });
    expect(mocks.createShift).not.toHaveBeenCalled();
  });

  it("refuses invalid input and saves nothing", async () => {
    const state = await approve("abc");

    expect(state).toEqual({ status: "error", message: expect.stringMatching(/preview/i) });
    expect(mocks.createShift).not.toHaveBeenCalled();
  });
});

describe("approveShift saves the shift (#24 AC3)", () => {
  it("saves the shift, entries and shares as APPROVED by the caller", async () => {
    const state = await approve("100.00", SAM_AND_BEN);

    expect(state).toEqual({ status: "approved", shiftId: "shift-1" });
    expect(mocks.createShift).toHaveBeenCalledTimes(1);
    expect(mocks.createShift).toHaveBeenCalledWith({
      data: {
        venueId: "venue-a",
        date: new Date("2026-12-11T00:00:00.000Z"),
        totalCents: 10000,
        ruleType: "HOURS_X_POINTS",
        setAsidePercent: null,
        status: "APPROVED",
        createdById: "u-mgr",
        approvedById: "u-mgr",
        approvedAt: expect.any(Date),
        approvalKey: KEY,
        entries: {
          create: [
            { membershipId: "m-sam", hours: 6, points: 1, inSetAside: false },
            { membershipId: "m-ben", hours: 4, points: 0.5, inSetAside: false },
          ],
        },
        shares: {
          create: [
            { membershipId: "m-sam", amountCents: 7500, leftoverCents: 0 },
            { membershipId: "m-ben", amountCents: 2500, leftoverCents: 0 },
          ],
        },
      },
      select: { id: true },
    });
  });

  it("saves shares that sum to the total exactly", async () => {
    await approve("100.01", [
      { membershipId: "m-sam", hours: "3" },
      { membershipId: "m-ben", hours: "3" },
    ]);

    const { shares } = mocks.createShift.mock.calls[0][0].data;
    const sum = shares.create.reduce(
      (acc: number, s: { amountCents: number }) => acc + s.amountCents,
      0,
    );
    expect(sum).toBe(10001);
  });

  it("saves which share got the leftover cent (#28 AC5)", async () => {
    await approve("100.01", [
      { membershipId: "m-sam", hours: "6" },
      { membershipId: "m-ben", hours: "4" },
    ]);

    const { shares } = mocks.createShift.mock.calls[0][0].data;
    expect(shares.create).toEqual([
      { membershipId: "m-sam", amountCents: 7501, leftoverCents: 1 },
      { membershipId: "m-ben", amountCents: 2500, leftoverCents: 0 },
    ]);
  });

  it("recomputes the split on the server and ignores amounts, points or users sent by the client", async () => {
    const form = shiftForm("100.00", SAM_AND_BEN);
    form.set("entries.0.cents", "999999");
    form.set("entries.0.points", "10");
    form.set("createdById", "u-someone-else");

    await approveShift({ status: "idle" }, form);

    const { data } = mocks.createShift.mock.calls[0][0];
    expect(data.createdById).toBe("u-mgr");
    expect(data.entries.create[0]).toEqual({
      membershipId: "m-sam",
      hours: 6,
      points: 1,
      inSetAside: false,
    });
    expect(data.shares.create[0]).toEqual({
      membershipId: "m-sam",
      amountCents: 7500,
      leftoverCents: 0,
    });
  });
});

describe("approveShift refuses a preview made under another rule (#26 security review Medium)", () => {
  it("refuses when the venue's rule changed since the preview, and saves nothing", async () => {
    mocks.loadPoolingRuleType.mockResolvedValue("POINTS");

    await expect(
      approveShift({ status: "idle" }, shiftForm("100.00", SAM_AND_BEN, "venue-a", "HOURS")),
    ).resolves.toEqual({
      status: "error",
      message: "The pooling rule changed since your preview. Preview the shift again.",
    });
    expect(mocks.createShift).not.toHaveBeenCalled();
  });

  it.each(["", "EVERYONE_EQUAL"])(
    "refuses a missing or unknown previewed rule (%j) and saves nothing",
    async (ruleType) => {
      await expect(
        approveShift({ status: "idle" }, shiftForm("100.00", SAM_AND_BEN, "venue-a", ruleType)),
      ).resolves.toEqual({ status: "error", message: "Preview the shift again before approving" });
      expect(mocks.createShift).not.toHaveBeenCalled();
    },
  );
});

describe("approveShift refuses a split that changed since the preview (#61 AC1)", () => {
  it("refuses when a job role's points changed since the preview, and saves nothing", async () => {
    const previewed = shiftForm("100.00", SAM_AND_BEN);
    mocks.listShiftRoster.mockResolvedValue([
      ROSTER[0],
      { ...ROSTER[1], points: 0.75 }, // the owner edited Busser points after the preview
    ]);

    await expect(approveShift({ status: "idle" }, previewed)).resolves.toEqual({
      status: "error",
      message: "The split changed since your preview. Preview the shift again.",
    });
    expect(mocks.createShift).not.toHaveBeenCalled();
  });

  it.each(["", "x".repeat(20_001)])(
    "refuses a missing or oversized preview fingerprint and saves nothing",
    async (preview) => {
      const form = shiftForm("100.00", SAM_AND_BEN, "venue-a", "HOURS_X_POINTS", preview);

      await expect(approveShift({ status: "idle" }, form)).resolves.toEqual({
        status: "error",
        message: "Preview the shift again before approving",
      });
      expect(mocks.createShift).not.toHaveBeenCalled();
    },
  );

  it("saves when the split still matches the preview", async () => {
    await expect(approve()).resolves.toEqual({ status: "approved", shiftId: "shift-1" });
  });
});

describe("approveShift reads and saves under the venue lock (#61 AC2)", () => {
  it("locks the venue row, then reads the roster and rule and saves, in one transaction", async () => {
    await expect(approve()).resolves.toEqual({ status: "approved", shiftId: "shift-1" });

    expect(mocks.lockVenue).toHaveBeenCalledTimes(1);
    const [sql, ...params] = mocks.lockVenue.mock.calls[0];
    expect((sql as TemplateStringsArray).join("?")).toMatch(
      /FROM "Venue" WHERE "id" = \? FOR UPDATE/,
    );
    expect(params).toEqual(["venue-a"]);
    expect(mocks.listShiftRoster).toHaveBeenCalledWith(TX, "venue-a");
    expect(mocks.loadPoolingRuleType).toHaveBeenCalledWith(TX, "venue-a");
    const lockedAt = mocks.lockVenue.mock.invocationCallOrder[0];
    expect(lockedAt).toBeLessThan(mocks.listShiftRoster.mock.invocationCallOrder[0]);
    expect(lockedAt).toBeLessThan(mocks.loadPoolingRuleType.mock.invocationCallOrder[0]);
    expect(mocks.createShift.mock.contexts[0]).toBe(TX.shift);
  });

  it("refuses a member who is no longer STAFF (promoted since the preview), and saves nothing", async () => {
    const previewed = shiftForm("100.00", SAM_AND_BEN);
    // Ben became a MANAGER: the roster now lists every member with their role (#27).
    mocks.listShiftRoster.mockResolvedValue([ROSTER[0], { ...ROSTER[1], role: "MANAGER" }]);

    await expect(approveShift({ status: "idle" }, previewed)).resolves.toEqual({
      status: "error",
      message: TIP_POOL_EXCLUSION_MESSAGE,
    });
    expect(mocks.createShift).not.toHaveBeenCalled();
  });
});

describe("approveShift re-checks the caller's role under the lock (#62 security review Low 2)", () => {
  it("re-reads the caller's membership after locking the venue row", async () => {
    await approve();

    expect(TX.membership.findUnique).toHaveBeenCalledWith({
      where: { userId_venueId: { userId: "u-mgr", venueId: "venue-a" } },
      select: { role: true },
    });
    expect(mocks.lockVenue.mock.invocationCallOrder[0]).toBeLessThan(
      TX.membership.findUnique.mock.invocationCallOrder[0],
    );
  });

  it.each([
    { name: "demoted to STAFF", membership: { role: "STAFF" } },
    { name: "removed from the venue", membership: null },
  ])("refuses a caller $name since the role check, and saves nothing", async ({ membership }) => {
    TX.membership.findUnique.mockResolvedValue(membership);

    await expect(approve()).resolves.toEqual({
      status: "error",
      message: "You can't manage shifts for this venue",
    });
    expect(mocks.createShift).not.toHaveBeenCalled();
  });
});

describe("approveShift refuses a supervisor (#27)", () => {
  it("refuses a member whose job role became supervisor since the preview, and saves nothing", async () => {
    const previewed = shiftForm("100.00", SAM_AND_BEN);
    mocks.listShiftRoster.mockResolvedValue([ROSTER[0], { ...ROSTER[1], supervisor: true }]);

    await expect(approveShift({ status: "idle" }, previewed)).resolves.toEqual({
      status: "error",
      message: TIP_POOL_EXCLUSION_MESSAGE,
    });
    expect(mocks.createShift).not.toHaveBeenCalled();
  });
});

describe("approveShift with the venue's set-aside (#32)", () => {
  const BUSSERS = { staffRoleId: "sr-busser", staffRoleName: "Busser", percent: 10 };

  function setAsideFingerprint(total: string): string {
    const { rows, setAside } = splitShift(
      ROSTER,
      {
        totalCents: Math.round(Number(total) * 100),
        entries: SAM_AND_BEN.map(({ membershipId, hours }) => ({
          membershipId,
          hours: Number(hours),
        })),
      },
      "HOURS_X_POINTS",
      BUSSERS,
    );
    return previewFingerprint(rows, setAside);
  }

  it("saves the set-aside percent and who was in it", async () => {
    mocks.readSetAside.mockResolvedValue(BUSSERS);

    const state = await approveShift(
      { status: "idle" },
      shiftForm("100.00", SAM_AND_BEN, "venue-a", "HOURS_X_POINTS", setAsideFingerprint("100.00")),
    );

    expect(state).toEqual({ status: "approved", shiftId: "shift-1" });
    expect(mocks.readSetAside).toHaveBeenCalledWith(TX, "venue-a");
    const { data } = mocks.createShift.mock.calls[0][0];
    expect(data.setAsidePercent).toBe(10);
    expect(data.entries.create.map((e: { inSetAside: boolean }) => e.inSetAside)).toEqual([
      false,
      true,
    ]);
    expect(data.shares.create.map((s: { amountCents: number }) => s.amountCents)).toEqual([
      9000, 1000,
    ]);
  });

  it("refuses a preview made before the set-aside was saved, and saves nothing", async () => {
    mocks.readSetAside.mockResolvedValue(BUSSERS);

    const state = await approve("100.00"); // previewed without a set-aside

    expect(state).toEqual({
      status: "error",
      message: "The split changed since your preview. Preview the shift again.",
    });
    expect(mocks.createShift).not.toHaveBeenCalled();
  });
});

describe("approveShift is idempotent (#46)", () => {
  it("saves the shift once: a replay of the same previewed shift returns the first shift", async () => {
    const first = await approve();
    TX.shift.findUnique.mockResolvedValue({
      id: "shift-1",
      venueId: "venue-a",
      date: SUBMITTED_DATE,
      totalCents: 10000,
    });
    const replay = await approve();

    expect(first).toEqual({ status: "approved", shiftId: "shift-1" });
    expect(replay).toEqual({ status: "approved", shiftId: "shift-1", alreadyApproved: true });
    expect(mocks.createShift).toHaveBeenCalledTimes(1);
    expect(TX.shift.findUnique).toHaveBeenLastCalledWith({
      where: { approvalKey: KEY },
      select: {
        id: true,
        venueId: true,
        date: true,
        totalCents: true,
        entries: { select: { membershipId: true, hours: true } },
      },
    });
  });

  it("answers a replay as already approved even if the rule or split changed since", async () => {
    TX.shift.findUnique.mockResolvedValue({
      id: "shift-1",
      venueId: "venue-a",
      date: SUBMITTED_DATE,
      totalCents: 10000,
    });
    mocks.loadPoolingRuleType.mockResolvedValue("HOURS");

    const state = await approve();

    expect(state).toEqual({ status: "approved", shiftId: "shift-1", alreadyApproved: true });
    expect(mocks.createShift).not.toHaveBeenCalled();
  });

  it("looks the key up under the venue lock, after re-checking the caller's role", async () => {
    TX.membership.findUnique.mockResolvedValue({ role: "STAFF" });

    const state = await approve();

    expect(state.status).toBe("error");
    expect(mocks.lockVenue).toHaveBeenCalled();
    expect(TX.shift.findUnique).not.toHaveBeenCalled();
    expect(mocks.createShift).not.toHaveBeenCalled();
  });

  it.each([
    ["no key", null],
    ["a short key", "abc"],
    ["a key with other characters", "a".repeat(42) + "="],
  ])("asks to preview again for %s, and saves nothing", async (_name, key) => {
    const state = await approveShift(
      { status: "idle" },
      shiftForm("100.00", SAM_AND_BEN, "venue-a", "HOURS_X_POINTS", undefined, key),
    );

    expect(state).toEqual({ status: "error", message: "Preview the shift again before approving" });
    expect(mocks.lockVenue).not.toHaveBeenCalled();
    expect(mocks.createShift).not.toHaveBeenCalled();
  });

  it("refuses a key another venue already used (IDOR), without revealing that shift", async () => {
    TX.shift.findUnique.mockResolvedValue({ id: "shift-of-venue-b", venueId: "venue-b" });

    const state = await approve();

    expect(state).toEqual({ status: "error", message: "Preview the shift again before approving" });
    expect(JSON.stringify(state)).not.toContain("shift-of-venue-b");
    expect(mocks.createShift).not.toHaveBeenCalled();
  });

  it("refuses when the key's unique index rejects the save (a concurrent use of the key)", async () => {
    mocks.createShift.mockRejectedValue(
      Object.assign(new Error("Unique constraint failed on approvalKey"), { code: "P2002" }),
    );

    const state = await approve();

    expect(state).toEqual({ status: "error", message: "Preview the shift again before approving" });
  });

  it.each([
    ["date", { date: new Date("2026-12-10T00:00:00.000Z"), totalCents: 10000 }],
    ["total", { date: SUBMITTED_DATE, totalCents: 9000 }],
  ])(
    "refuses a reused key whose saved shift has another %s, and saves nothing (#46 review Low 1)",
    async (_field, saved) => {
      TX.shift.findUnique.mockResolvedValue({ ...SAVED_SHIFT, ...saved });

      const state = await approve();

      expect(state).toEqual({
        status: "error",
        message: "Preview the shift again before approving",
      });
      expect(mocks.createShift).not.toHaveBeenCalled();
    },
  );

  it.each([
    [
      "other hours",
      [
        { membershipId: "m-sam", hours: "5" },
        { membershipId: "m-ben", hours: "4" },
      ],
    ],
    ["other staff", [{ membershipId: "m-sam", hours: "6" }]],
  ])(
    "refuses a reused key with the same total but %s, and saves nothing (#79 review)",
    async (_name, rows) => {
      TX.shift.findUnique.mockResolvedValue({ ...SAVED_SHIFT });

      const state = await approve("100.00", rows);

      expect(state).toEqual({
        status: "error",
        message: "Preview the shift again before approving",
      });
      expect(mocks.createShift).not.toHaveBeenCalled();
    },
  );

  it("counts staff listed in another order as the same shift", async () => {
    TX.shift.findUnique.mockResolvedValue({ ...SAVED_SHIFT });

    const state = await approve("100.00", [...SAM_AND_BEN].reverse());

    expect(state).toEqual({ status: "approved", shiftId: "shift-1", alreadyApproved: true });
  });

  it("still lets other save errors fail loudly", async () => {
    mocks.createShift.mockRejectedValue(new Error("connection lost"));

    await expect(approve()).rejects.toThrow("connection lost");
  });
});
