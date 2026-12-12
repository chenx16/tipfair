// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, NotSignedInError } from "../auth/role-guard";
import { correctionForm, fingerprintFor, savedShift } from "./correction-test-helpers";
import { saveShiftCorrection } from "./save-shift-correction";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  readSavedShift: vi.fn(),
  lockVenueRow: vi.fn(),
  refresh: vi.fn(),
}));

// The transaction client: re-reads the caller's role, updates the shift and writes the audit row.
const TX = vi.hoisted(() => ({
  membership: { findUnique: vi.fn() },
  shift: { update: vi.fn() },
  shiftEntry: { update: vi.fn() },
  shiftShare: { update: vi.fn() },
  auditLog: { create: vi.fn() },
}));

vi.mock("../auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("./saved-shift", () => ({ readSavedShift: mocks.readSavedShift }));
vi.mock("../venues/venue-lock", () => ({ lockVenueRow: mocks.lockVenueRow }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("../prisma", () => ({
  getPrisma: () => ({ $transaction: (fn: (tx: typeof TX) => Promise<unknown>) => fn(TX) }),
}));

const VERSION = "2026-12-11T20:00:00.000Z";

/** A form that matches a preview of $90.00 with Ben at 6h. */
function previewedForm(fields: Parameters<typeof correctionForm>[0] = {}): FormData {
  return correctionForm(fields, {
    preview: fingerprintFor(savedShift(), 9000, 6),
    version: VERSION,
  });
}

function nothingSaved(): void {
  expect(TX.shift.update).not.toHaveBeenCalled();
  expect(TX.shiftEntry.update).not.toHaveBeenCalled();
  expect(TX.shiftShare.update).not.toHaveBeenCalled();
  expect(TX.auditLog.create).not.toHaveBeenCalled();
}

beforeEach(() => {
  for (const fn of [mocks.requireRole, mocks.readSavedShift, mocks.lockVenueRow, mocks.refresh]) {
    fn.mockReset();
  }
  for (const fn of [
    TX.membership.findUnique,
    TX.shift.update,
    TX.shiftEntry.update,
    TX.shiftShare.update,
    TX.auditLog.create,
  ]) {
    fn.mockReset();
  }
  mocks.requireRole.mockResolvedValue({ venueId: "venue-a", userId: "u-mgr", role: "MANAGER" });
  TX.membership.findUnique.mockResolvedValue({ role: "MANAGER" });
  mocks.readSavedShift.mockResolvedValue(savedShift());
});

describe("saveShiftCorrection saves the recalculated split (#31 AC1)", () => {
  it("locks the venue, then updates the total, each entry's hours and each share", async () => {
    const state = await saveShiftCorrection({ status: "idle" }, previewedForm());

    expect(state).toEqual({ status: "saved" });
    expect(mocks.lockVenueRow).toHaveBeenCalledWith(TX, "venue-a");
    expect(mocks.readSavedShift).toHaveBeenCalledWith(TX, "venue-a", "shift-1");
    expect(TX.shift.update).toHaveBeenCalledWith({
      where: { id: "shift-1" },
      data: { totalCents: 9000 },
    });
    expect(TX.shiftEntry.update.mock.calls.map(([arg]) => arg)).toEqual([
      {
        where: { shiftId_membershipId: { shiftId: "shift-1", membershipId: "m-sam" } },
        data: { hours: 6 },
      },
      {
        where: { shiftId_membershipId: { shiftId: "shift-1", membershipId: "m-ben" } },
        data: { hours: 6 },
      },
    ]);
    expect(TX.shiftShare.update.mock.calls.map(([arg]) => arg)).toEqual([
      {
        where: { shiftId_membershipId: { shiftId: "shift-1", membershipId: "m-sam" } },
        data: { amountCents: 6000, leftoverCents: 0 },
      },
      {
        where: { shiftId_membershipId: { shiftId: "shift-1", membershipId: "m-ben" } },
        data: { amountCents: 3000, leftoverCents: 0 },
      },
    ]);
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("refuses when the shift changed since the preview, and saves nothing", async () => {
    mocks.readSavedShift.mockResolvedValue(savedShift({ version: "2026-12-12T09:00:00.000Z" }));

    const state = await saveShiftCorrection({ status: "idle" }, previewedForm());

    expect(state).toEqual({
      status: "error",
      message: "This shift changed since your preview. Preview the correction again.",
    });
    nothingSaved();
  });

  it("refuses when the split differs from the preview, and saves nothing", async () => {
    const state = await saveShiftCorrection(
      { status: "idle" },
      previewedForm({ total: "95.00" }), // previewed $90.00
    );

    expect(state).toEqual({
      status: "error",
      message: "The split changed since your preview. Preview the correction again.",
    });
    nothingSaved();
  });

  it("refuses a correction that changes nothing", async () => {
    const form = correctionForm(
      { total: "100.00", benHours: "4" },
      { preview: fingerprintFor(savedShift(), 10000, 4), version: VERSION },
    );

    const state = await saveShiftCorrection({ status: "idle" }, form);

    expect(state).toEqual({
      status: "error",
      message: "Nothing changed: edit the total or hours first.",
    });
    nothingSaved();
  });

  it("needs a reason", async () => {
    const state = await saveShiftCorrection({ status: "idle" }, previewedForm({ reason: " " }));

    expect(state).toMatchObject({ status: "error", fieldErrors: { reason: expect.any(String) } });
    nothingSaved();
  });

  it("answers 'Shift not found' for a shift of another venue (IDOR), and saves nothing", async () => {
    mocks.readSavedShift.mockResolvedValue(null);

    const state = await saveShiftCorrection({ status: "idle" }, previewedForm());

    expect(state).toEqual({ status: "error", message: "Shift not found." });
    nothingSaved();
  });
});

describe("saveShiftCorrection access (#31 AC1)", () => {
  it("checks OWNER or MANAGER of the submitted venue first", async () => {
    await saveShiftCorrection({ status: "idle" }, previewedForm());

    expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER", "MANAGER"]);
  });

  it.each([
    ["STAFF (or another venue)", new ForbiddenError(), "You can't manage shifts for this venue"],
    ["a signed-out user", new NotSignedInError(), "Sign in to manage shifts"],
  ])("refuses %s and saves nothing", async (_name, error, message) => {
    mocks.requireRole.mockRejectedValue(error);

    const state = await saveShiftCorrection({ status: "idle" }, previewedForm());

    expect(state).toEqual({ status: "error", message });
    nothingSaved();
  });

  it("re-checks the caller's role under the venue lock (demoted since the preview)", async () => {
    TX.membership.findUnique.mockResolvedValue({ role: "STAFF" });

    const state = await saveShiftCorrection({ status: "idle" }, previewedForm());

    expect(state).toEqual({ status: "error", message: "You can't manage shifts for this venue" });
    expect(TX.membership.findUnique).toHaveBeenCalledWith({
      where: { userId_venueId: { userId: "u-mgr", venueId: "venue-a" } },
      select: { role: true },
    });
    nothingSaved();
  });
});

describe("saveShiftCorrection writes an audit row (#31 AC2)", () => {
  it("records who, before, after and the reason in the same transaction", async () => {
    await saveShiftCorrection(
      { status: "idle" },
      previewedForm({ reason: "  Ben stayed until close " }),
    );

    expect(TX.auditLog.create).toHaveBeenCalledWith({
      data: {
        venueId: "venue-a",
        actorId: "u-mgr",
        action: "shift.corrected",
        entityType: "Shift",
        entityId: "shift-1",
        before: {
          totalCents: 10000,
          entries: [
            { membershipId: "m-sam", hours: 6, cents: 7500 },
            { membershipId: "m-ben", hours: 4, cents: 2500 },
          ],
          setAside: null,
        },
        after: {
          totalCents: 9000,
          entries: [
            { membershipId: "m-sam", hours: 6, cents: 6000 },
            { membershipId: "m-ben", hours: 6, cents: 3000 },
          ],
          setAside: null,
        },
        reason: "Ben stayed until close",
      },
    });
  });
});

describe("saveShiftCorrection refuses the caller's own shift (#31 security review Low 1)", () => {
  it("refuses a manager who worked the shift (promoted since), and saves nothing", async () => {
    mocks.requireRole.mockResolvedValue({
      id: "m-ben",
      venueId: "venue-a",
      userId: "u-ben",
      role: "MANAGER",
    });
    TX.membership.findUnique.mockResolvedValue({ id: "m-ben", role: "MANAGER" });

    const state = await saveShiftCorrection({ status: "idle" }, previewedForm());

    expect(state).toEqual({
      status: "error",
      message: "You worked this shift, so another manager or the owner must correct it.",
    });
    nothingSaved();
  });
});
