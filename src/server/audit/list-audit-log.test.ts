// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, NotSignedInError } from "../auth/role-guard";
import { listAuditLog } from "./list-audit-log";

const mocks = vi.hoisted(() => ({ requireRole: vi.fn(), findMany: vi.fn() }));

vi.mock("../auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("../prisma", () => ({ getPrisma: () => ({ auditLog: { findMany: mocks.findMany } }) }));

beforeEach(() => {
  mocks.requireRole.mockReset();
  mocks.findMany.mockReset();
});

describe("listAuditLog (#31 AC3)", () => {
  it("lists the venue's audit rows, newest first, for OWNER or MANAGER", async () => {
    mocks.requireRole.mockResolvedValue({ venueId: "venue-a", userId: "u-mgr", role: "MANAGER" });
    mocks.findMany.mockResolvedValue([
      {
        id: "a-2",
        createdAt: new Date("2026-12-12T09:30:00.000Z"),
        action: "shift.corrected",
        entityType: "Shift",
        entityId: "shift-1",
        before: { totalCents: 10000 },
        after: { totalCents: 9000 },
        reason: "Recount",
        actor: { name: null, email: "manager@example.com" },
      },
      {
        id: "a-1",
        createdAt: new Date("2026-12-11T08:00:00.000Z"),
        action: "pooling_rule.changed",
        entityType: "PoolingRule",
        entityId: "venue-a",
        before: null,
        after: { type: "HOURS" },
        reason: null,
        actor: { name: "Olive Owner", email: "owner@example.com" },
      },
    ]);

    await expect(listAuditLog("venue-a")).resolves.toEqual([
      {
        id: "a-2",
        at: "2026-12-12T09:30:00.000Z",
        who: "manager@example.com",
        action: "shift.corrected",
        entityType: "Shift",
        entityId: "shift-1",
        before: '{"totalCents":10000}',
        after: '{"totalCents":9000}',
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
  });
});
