// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "../auth/role-guard";
import { deleteVenue, renameVenue } from "./manage-venue";
import { initialVenueAdminState } from "./venue-admin-state";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  venueFindUnique: vi.fn(),
  venueUpdate: vi.fn(),
  auditLogCreate: vi.fn(),
  lockVenue: vi.fn(),
  refresh: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT ${path}`);
  }),
}));

vi.mock("../auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("../prisma", () => {
  const tx = {
    $queryRaw: mocks.lockVenue,
    venue: { findUnique: mocks.venueFindUnique, update: mocks.venueUpdate },
    auditLog: { create: mocks.auditLogCreate },
  };
  return {
    getPrisma: () => ({ $transaction: (fn: (t: typeof tx) => Promise<unknown>) => fn(tx) }),
  };
});

const NOW = new Date("2026-12-14T10:00:00Z");
const OWNER = { id: "m-owner", userId: "u-owner", venueId: "venue-a", role: "OWNER" };

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: NOW });
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.requireRole.mockResolvedValue(OWNER);
  mocks.venueFindUnique.mockResolvedValue({ id: "venue-a", name: "Corner Café" });
  mocks.venueUpdate.mockResolvedValue({});
  mocks.auditLogCreate.mockResolvedValue({});
});

afterEach(() => {
  vi.useRealTimers();
});

describe("renameVenue", () => {
  const rename = (fields: Record<string, string>) =>
    renameVenue("venue-a", initialVenueAdminState, form(fields));

  it("lets only the OWNER rename, saves the trimmed name and writes an audit row", async () => {
    await expect(rename({ name: "  Corner Bistro " })).resolves.toEqual({ status: "saved" });

    expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER"]);
    expect(mocks.lockVenue).toHaveBeenCalled();
    expect(mocks.venueUpdate).toHaveBeenCalledWith({
      where: { id: "venue-a" },
      data: { name: "Corner Bistro" },
    });
    expect(mocks.auditLogCreate).toHaveBeenCalledWith({
      data: {
        venueId: "venue-a",
        actorId: "u-owner",
        action: "venue.renamed",
        entityType: "Venue",
        entityId: "venue-a",
        before: { name: "Corner Café" },
        after: { name: "Corner Bistro" },
      },
    });
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("shows a field error for an empty name and saves nothing", async () => {
    await expect(rename({ name: "   " })).resolves.toMatchObject({
      status: "invalid",
      fieldErrors: { name: "Venue name is required" },
    });
    expect(mocks.venueUpdate).not.toHaveBeenCalled();
  });

  it("rejects a MANAGER, STAFF or another venue's user before touching the venue", async () => {
    mocks.requireRole.mockRejectedValue(new ForbiddenError());

    await expect(rename({ name: "Mine now" })).rejects.toThrow(ForbiddenError);
    expect(mocks.venueUpdate).not.toHaveBeenCalled();
  });
});

describe("deleteVenue", () => {
  const remove = (fields: Record<string, string>) =>
    deleteVenue("venue-a", initialVenueAdminState, form(fields));

  it("archives the venue when the OWNER types its name, audits it and opens the dashboard", async () => {
    await expect(remove({ confirmName: "Corner Café" })).rejects.toThrow(
      "NEXT_REDIRECT /dashboard",
    );

    expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER"]);
    expect(mocks.venueUpdate).toHaveBeenCalledWith({
      where: { id: "venue-a" },
      data: { archivedAt: NOW },
    });
    expect(mocks.auditLogCreate).toHaveBeenCalledWith({
      data: {
        venueId: "venue-a",
        actorId: "u-owner",
        action: "venue.deleted",
        entityType: "Venue",
        entityId: "venue-a",
        before: { name: "Corner Café" },
        after: { archivedAt: NOW.toISOString() },
      },
    });
  });

  it("refuses when the typed name does not match, and deletes nothing", async () => {
    await expect(remove({ confirmName: "corner cafe" })).resolves.toMatchObject({
      status: "invalid",
      fieldErrors: { confirmName: "Type the venue name exactly to delete it" },
    });
    expect(mocks.venueUpdate).not.toHaveBeenCalled();
    expect(mocks.auditLogCreate).not.toHaveBeenCalled();
  });

  it("rejects anyone but the OWNER", async () => {
    mocks.requireRole.mockRejectedValue(new ForbiddenError());

    await expect(remove({ confirmName: "Corner Café" })).rejects.toThrow(ForbiddenError);
    expect(mocks.venueUpdate).not.toHaveBeenCalled();
  });
});
