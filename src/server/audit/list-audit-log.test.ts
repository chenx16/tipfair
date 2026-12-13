// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, NotSignedInError } from "../auth/role-guard";
import { listAuditLog } from "./list-audit-log";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  findMany: vi.fn(),
  members: vi.fn(),
  roles: vi.fn(),
  shifts: vi.fn(),
}));

vi.mock("../auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("../prisma", () => ({
  getPrisma: () => ({
    auditLog: { findMany: mocks.findMany },
    membership: { findMany: mocks.members },
    staffRole: { findMany: mocks.roles },
    shift: { findMany: mocks.shifts },
  }),
}));

const CORRECTION_ROW = {
  id: "a-2",
  createdAt: new Date("2026-12-12T09:30:00.000Z"),
  action: "shift.corrected",
  entityType: "Shift",
  entityId: "shift-1",
  before: {
    totalCents: 10000,
    entries: [{ membershipId: "m-sam", hours: 6, cents: 10000 }],
    setAside: null,
  },
  after: {
    totalCents: 9000,
    entries: [{ membershipId: "m-sam", hours: 6, cents: 9000 }],
    setAside: null,
  },
  reason: "Recount",
  actor: { name: null, email: "manager@example.com" },
};

const RULE_ROW = {
  id: "a-1",
  createdAt: new Date("2026-12-11T08:00:00.000Z"),
  action: "pooling_rule.changed",
  entityType: "PoolingRule",
  entityId: "venue-a",
  before: null,
  after: { type: "HOURS" },
  reason: null,
  actor: { name: "Olive Owner", email: "owner@example.com" },
};

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.members.mockResolvedValue([]);
  mocks.roles.mockResolvedValue([]);
  mocks.shifts.mockResolvedValue([]);
});

describe("listAuditLog (#31 AC3)", () => {
  it("lists the venue's audit rows, newest first, for OWNER or MANAGER", async () => {
    mocks.requireRole.mockResolvedValue({ venueId: "venue-a", userId: "u-mgr", role: "MANAGER" });
    mocks.findMany.mockResolvedValue([CORRECTION_ROW, RULE_ROW]);

    const entries = await listAuditLog("venue-a");

    expect(entries.map(({ summary, ...rest }) => (void summary, rest))).toEqual([
      {
        id: "a-2",
        at: "2026-12-12T09:30:00.000Z",
        who: "manager@example.com",
        action: "shift.corrected",
        entityType: "Shift",
        entityId: "shift-1",
        before: JSON.stringify(CORRECTION_ROW.before),
        after: JSON.stringify(CORRECTION_ROW.after),
        reason: "Recount",
      },
      {
        id: "a-1",
        at: "2026-12-11T08:00:00.000Z",
        who: "Olive Owner",
        action: "pooling_rule.changed",
        entityType: "PoolingRule",
        entityId: "venue-a",
        before: null,
        after: '{"type":"HOURS"}',
        reason: null,
      },
    ]);
    expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER", "MANAGER"]);
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { venueId: "venue-a" },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 100,
      }),
    );
  });

  it.each([
    ["STAFF (or another venue)", new ForbiddenError()],
    ["a signed-out user", new NotSignedInError()],
  ])("refuses %s and reads nothing", async (_name, error) => {
    mocks.requireRole.mockRejectedValue(error);

    await expect(listAuditLog("venue-a")).rejects.toThrow(error.constructor as typeof Error);
    expect(mocks.findMany).not.toHaveBeenCalled();
    expect(mocks.members).not.toHaveBeenCalled();
  });
});

describe("listAuditLog summaries with names from the venue (#75 AC2)", () => {
  beforeEach(() => {
    mocks.requireRole.mockResolvedValue({ venueId: "venue-a", userId: "u-mgr", role: "MANAGER" });
  });

  it("summarises each row with member names and shift dates", async () => {
    mocks.findMany.mockResolvedValue([CORRECTION_ROW, RULE_ROW]);
    mocks.members.mockResolvedValue([
      { id: "m-sam", user: { name: "Sam Server", email: "sam@x" } },
    ]);
    mocks.shifts.mockResolvedValue([{ id: "shift-1", date: new Date("2026-12-10T00:00:00.000Z") }]);

    const [correction, rule] = await listAuditLog("venue-a");

    expect(correction.summary).toEqual({
      title: "Shift corrected",
      subject: "Shift on 2026-12-10",
      lines: ["Total tips: $100.00 → $90.00", "Sam Server: 6h, $100.00 → 6h, $90.00"],
    });
    expect(rule.summary).toEqual({
      title: "Pooling rule changed",
      subject: "Pooling rule",
      lines: ["Rule: none → Hours only"],
    });
  });

  it("looks names up only within the caller's venue", async () => {
    mocks.findMany.mockResolvedValue([
      CORRECTION_ROW,
      {
        ...RULE_ROW,
        id: "a-3",
        action: "membership.role_changed",
        entityType: "Membership",
        entityId: "m-ben",
        before: { role: "STAFF", staffRoleId: "r-busser" },
        after: { role: "MANAGER", staffRoleId: null },
      },
    ]);

    await listAuditLog("venue-a");

    expect(mocks.members).toHaveBeenCalledWith({
      where: { id: { in: ["m-sam", "m-ben"] }, venueId: "venue-a" },
      select: { id: true, user: { select: { name: true, email: true } } },
    });
    expect(mocks.roles).toHaveBeenCalledWith({
      where: { id: { in: ["r-busser"] }, venueId: "venue-a" },
      select: { id: true, name: true },
    });
    expect(mocks.shifts).toHaveBeenCalledWith({
      where: { id: { in: ["shift-1"] }, venueId: "venue-a" },
      select: { id: true, date: true },
    });
  });

  it("shows an id from another venue (not found in this one) as a removed member", async () => {
    mocks.findMany.mockResolvedValue([CORRECTION_ROW]);
    mocks.members.mockResolvedValue([]); // m-sam is not a member of venue-a

    const [correction] = await listAuditLog("venue-a");

    expect(correction.summary?.lines).toContain("removed member: 6h, $100.00 → 6h, $90.00");
    expect(correction.summary?.subject).toBe("Shift");
  });

  it("uses the member's email when they have no name", async () => {
    mocks.findMany.mockResolvedValue([CORRECTION_ROW]);
    mocks.members.mockResolvedValue([{ id: "m-sam", user: { name: null, email: "sam@x" } }]);

    const [correction] = await listAuditLog("venue-a");

    expect(correction.summary?.lines).toContain("sam@x: 6h, $100.00 → 6h, $90.00");
  });

  it("gives no summary for an unknown action, so the raw JSON shows", async () => {
    mocks.findMany.mockResolvedValue([{ ...RULE_ROW, action: "venue.renamed" }]);

    const [entry] = await listAuditLog("venue-a");

    expect(entry.summary).toBeNull();
    expect(entry.after).toBe('{"type":"HOURS"}');
  });
});
