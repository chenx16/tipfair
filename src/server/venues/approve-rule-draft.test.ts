// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Decimal } from "../generated/prisma/internal/prismaNamespace";
import { ForbiddenError, NotSignedInError } from "../auth/role-guard";
import { settingsVersion, type SavedSettings } from "@/lib/rules/settings-version";
import { approveRuleDraft } from "./approve-rule-draft";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  lockVenueRow: vi.fn(),
  refresh: vi.fn(),
}));

const TX = vi.hoisted(() => ({
  staffRole: { findMany: vi.fn(), update: vi.fn() },
  poolingRule: { findUnique: vi.fn(), upsert: vi.fn() },
  auditLog: { create: vi.fn() },
}));

vi.mock("../auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("./venue-lock", () => ({ lockVenueRow: mocks.lockVenueRow }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("../prisma", () => ({
  getPrisma: () => ({ $transaction: (fn: (tx: typeof TX) => Promise<unknown>) => fn(TX) }),
}));

const ROLES = [
  { id: "sr-server", name: "Server", points: new Decimal("1.00"), isSupervisor: false },
  { id: "sr-busser", name: "Busser", points: new Decimal("0.50"), isSupervisor: false },
  { id: "sr-bar", name: "Bar", points: new Decimal("1.00"), isSupervisor: false },
  { id: "sr-lead", name: "Shift lead", points: new Decimal("1.00"), isSupervisor: true },
];

/** The saved settings the mocks return by default (rule, no set-aside, the ROLES points). */
const SAVED: SavedSettings = {
  type: "HOURS_X_POINTS",
  setAside: null,
  roles: ROLES.map((role) => ({ id: role.id, points: role.points.toNumber() })),
};

function draftForm(fields: Record<string, string> = {}): FormData {
  const data = new FormData();
  const all = {
    type: "HOURS_X_POINTS",
    "points.sr-server": "1",
    "points.sr-busser": "0.5",
    "points.sr-bar": "1",
    "points.sr-lead": "1",
    setAsideRoleId: "",
    setAsidePercent: "",
    // The builder sends back the version of the settings it started from (Low 4).
    version: settingsVersion(SAVED),
    ...fields,
  };
  for (const [key, value] of Object.entries(all)) data.set(key, value);
  return data;
}

function nothingWritten(): void {
  expect(TX.staffRole.update).not.toHaveBeenCalled();
  expect(TX.poolingRule.upsert).not.toHaveBeenCalled();
  expect(TX.auditLog.create).not.toHaveBeenCalled();
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireRole.mockResolvedValue({ venueId: "venue-a", userId: "u-owner", role: "OWNER" });
  TX.staffRole.findMany.mockResolvedValue(ROLES);
  TX.poolingRule.findUnique.mockResolvedValue({
    type: "HOURS_X_POINTS",
    setAsideStaffRoleId: null,
    setAsidePercent: null,
  });
});

describe("approveRuleDraft access (#32 AC4)", () => {
  it("is for the OWNER of the venue only", async () => {
    await approveRuleDraft("venue-a", { status: "idle" }, draftForm());

    expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER"]);
  });

  it.each([
    [
      "a MANAGER, STAFF or another venue",
      new ForbiddenError(),
      "You can't change this venue's settings",
    ],
    ["a signed-out user", new NotSignedInError(), "Sign in to change settings"],
  ])("refuses %s and writes nothing", async (_name, error, formError) => {
    mocks.requireRole.mockRejectedValue(error);

    const state = await approveRuleDraft("venue-a", { status: "idle" }, draftForm());

    expect(state).toEqual({ status: "invalid", fieldErrors: {}, formError });
    nothingWritten();
  });
});

describe("approveRuleDraft saves the draft (#32 AC4)", () => {
  it("writes nothing for an unchanged draft", async () => {
    const state = await approveRuleDraft("venue-a", { status: "idle" }, draftForm());

    expect(state).toEqual({ status: "saved" });
    expect(mocks.lockVenueRow).toHaveBeenCalledWith(TX, "venue-a");
    nothingWritten();
  });

  it("saves the rule type and set-aside with a pooling_rule.changed audit row", async () => {
    const state = await approveRuleDraft(
      "venue-a",
      { status: "idle" },
      draftForm({ type: "HOURS", setAsideRoleId: "sr-bar", setAsidePercent: "10" }),
    );

    expect(state).toEqual({ status: "saved" });
    expect(TX.poolingRule.upsert).toHaveBeenCalledWith({
      where: { venueId: "venue-a" },
      create: {
        venueId: "venue-a",
        type: "HOURS",
        setAsideStaffRoleId: "sr-bar",
        setAsidePercent: 10,
      },
      update: { type: "HOURS", setAsideStaffRoleId: "sr-bar", setAsidePercent: 10 },
    });
    expect(TX.auditLog.create).toHaveBeenCalledWith({
      data: {
        venueId: "venue-a",
        actorId: "u-owner",
        action: "pooling_rule.changed",
        entityType: "PoolingRule",
        entityId: "venue-a",
        before: { type: "HOURS_X_POINTS", setAside: null },
        after: { type: "HOURS", setAside: { staffRoleId: "sr-bar", percent: 10 } },
        reason: "Rule builder",
      },
    });
    expect(TX.staffRole.update).not.toHaveBeenCalled();
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("saves changed job-role points with a staff_role.updated audit row each", async () => {
    await approveRuleDraft("venue-a", { status: "idle" }, draftForm({ "points.sr-server": "2" }));

    expect(TX.staffRole.update).toHaveBeenCalledTimes(1);
    expect(TX.staffRole.update).toHaveBeenCalledWith({
      where: { id: "sr-server" },
      data: { points: 2 },
    });
    expect(TX.auditLog.create).toHaveBeenCalledWith({
      data: {
        venueId: "venue-a",
        actorId: "u-owner",
        action: "staff_role.updated",
        entityType: "StaffRole",
        entityId: "sr-server",
        before: { name: "Server", points: 1, isSupervisor: false },
        after: { name: "Server", points: 2, isSupervisor: false },
        reason: "Rule builder",
      },
    });
    expect(TX.poolingRule.upsert).not.toHaveBeenCalled();
  });

  it("clears a saved set-aside when the draft has none", async () => {
    TX.poolingRule.findUnique.mockResolvedValue({
      type: "HOURS_X_POINTS",
      setAsideStaffRoleId: "sr-bar",
      setAsidePercent: 10,
    });

    await approveRuleDraft(
      "venue-a",
      { status: "idle" },
      draftForm({
        version: settingsVersion({ ...SAVED, setAside: { staffRoleId: "sr-bar", percent: 10 } }),
      }),
    );

    expect(TX.poolingRule.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: { type: "HOURS_X_POINTS", setAsideStaffRoleId: null, setAsidePercent: null },
      }),
    );
  });

  it.each([
    [
      "a job role from another venue (IDOR)",
      { "points.sr-other": "1" },
      "Unknown job role. Reload the builder and try again.",
    ],
    [
      "a set-aside role from another venue (IDOR)",
      { setAsideRoleId: "sr-other", setAsidePercent: "10" },
      "Unknown job role. Reload the builder and try again.",
    ],
    [
      "a supervisor set-aside",
      { setAsideRoleId: "sr-lead", setAsidePercent: "10" },
      "Shift lead is a supervisor role and gets no share.",
    ],
  ])("refuses %s and writes nothing", async (_name, fields, formError) => {
    const state = await approveRuleDraft("venue-a", { status: "idle" }, draftForm(fields));

    expect(state).toEqual({ status: "invalid", fieldErrors: {}, formError });
    nothingWritten();
  });

  it("refuses an invalid draft before touching the database", async () => {
    const state = await approveRuleDraft(
      "venue-a",
      { status: "idle" },
      draftForm({ setAsideRoleId: "sr-bar", setAsidePercent: "75" }),
    );

    expect(state).toMatchObject({ status: "invalid" });
    expect(mocks.lockVenueRow).not.toHaveBeenCalled();
    nothingWritten();
  });
});

describe("approveRuleDraft refuses a stale draft (#32 security review Low 4)", () => {
  it("refuses when a role's points changed since the builder opened, and writes nothing", async () => {
    TX.staffRole.findMany.mockResolvedValue([
      { ...ROLES[0], points: new Decimal("1.50") },
      ...ROLES.slice(1),
    ]);

    const state = await approveRuleDraft(
      "venue-a",
      { status: "idle" },
      draftForm({ "points.sr-busser": "0.75" }),
    );

    expect(state).toEqual({
      status: "invalid",
      fieldErrors: {},
      formError:
        "The rule or job roles changed since you opened the builder. Reload it and try again.",
    });
    nothingWritten();
  });

  it("refuses when the rule changed since the builder opened, and writes nothing", async () => {
    TX.poolingRule.findUnique.mockResolvedValue({
      type: "POINTS",
      setAsideStaffRoleId: null,
      setAsidePercent: null,
    });

    const state = await approveRuleDraft(
      "venue-a",
      { status: "idle" },
      draftForm({ type: "HOURS" }),
    );

    expect(state).toMatchObject({
      status: "invalid",
      formError: expect.stringMatching(/changed since/),
    });
    nothingWritten();
  });

  it("refuses a draft without a version", async () => {
    const state = await approveRuleDraft("venue-a", { status: "idle" }, draftForm({ version: "" }));

    expect(state).toMatchObject({ status: "invalid" });
    nothingWritten();
  });
});
