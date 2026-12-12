// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, NotSignedInError } from "../auth/role-guard";
import { correctionForm, fingerprintFor, savedShift } from "./correction-test-helpers";
import { previewShiftCorrection } from "./preview-shift-correction";

const mocks = vi.hoisted(() => ({ requireRole: vi.fn(), readSavedShift: vi.fn() }));

vi.mock("../auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("./saved-shift", () => ({ readSavedShift: mocks.readSavedShift }));
vi.mock("../prisma", () => ({ getPrisma: () => ({}) }));

beforeEach(() => {
  mocks.requireRole.mockReset();
  mocks.readSavedShift.mockReset();
  mocks.requireRole.mockResolvedValue({ venueId: "venue-a", userId: "u-mgr", role: "MANAGER" });
  mocks.readSavedShift.mockResolvedValue(savedShift());
});

describe("previewShiftCorrection (#31 AC1)", () => {
  it("recalculates the split with the new total and hours, under the shift's own rule", async () => {
    const state = await previewShiftCorrection({ status: "idle" }, correctionForm());

    expect(state).toMatchObject({
      status: "ok",
      totalCents: 9000,
      version: "2026-12-11T20:00:00.000Z",
      preview: fingerprintFor(savedShift(), 9000, 6),
    });
    expect(state.status === "ok" && state.rows.map((row) => [row.name, row.cents])).toEqual([
      ["Sam Server", 6000],
      ["Ben Busser", 3000],
    ]);
    expect(mocks.readSavedShift).toHaveBeenCalledWith({}, "venue-a", "shift-1");
  });

  it("checks OWNER or MANAGER of the submitted venue first", async () => {
    await previewShiftCorrection({ status: "idle" }, correctionForm());

    expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER", "MANAGER"]);
  });

  it.each([
    ["STAFF (or another venue)", new ForbiddenError(), "You can't manage shifts for this venue"],
    ["a signed-out user", new NotSignedInError(), "Sign in to manage shifts"],
  ])("refuses %s and reads nothing", async (_name, error, message) => {
    mocks.requireRole.mockRejectedValue(error);

    const state = await previewShiftCorrection({ status: "idle" }, correctionForm());

    expect(state).toMatchObject({ status: "invalid", formError: message });
    expect(mocks.readSavedShift).not.toHaveBeenCalled();
  });

  it("answers 'Shift not found' for a shift that is not an approved shift of this venue (IDOR)", async () => {
    mocks.readSavedShift.mockResolvedValue(null);

    const state = await previewShiftCorrection(
      { status: "idle" },
      correctionForm({ shiftId: "shift-of-venue-b" }),
    );

    expect(state).toMatchObject({ status: "invalid", formError: "Shift not found." });
  });

  it("shows field errors for invalid input", async () => {
    const state = await previewShiftCorrection(
      { status: "idle" },
      correctionForm({ total: "abc", benHours: "-1" }),
    );

    expect(state).toMatchObject({ status: "invalid" });
    expect(state.status === "invalid" && Object.keys(state.fieldErrors).sort()).toEqual([
      "entries.1.hours",
      "total",
    ]);
  });

  it("explains why a shift approved before its rule was recorded can't be corrected", async () => {
    mocks.readSavedShift.mockResolvedValue(savedShift({ ruleType: null }));

    const state = await previewShiftCorrection({ status: "idle" }, correctionForm());

    expect(state).toMatchObject({
      status: "invalid",
      formError:
        "This shift was approved before pooling rules were recorded, so it can't be corrected.",
    });
  });
});

describe("previewShiftCorrection refuses the caller's own shift (#31 security review Low 1)", () => {
  it("refuses a manager who worked the shift (promoted since)", async () => {
    mocks.requireRole.mockResolvedValue({
      id: "m-ben",
      venueId: "venue-a",
      userId: "u-ben",
      role: "MANAGER",
    });

    const state = await previewShiftCorrection({ status: "idle" }, correctionForm());

    expect(state).toMatchObject({
      status: "invalid",
      formError: "You worked this shift, so another manager or the owner must correct it.",
    });
  });
});

describe("previewShiftCorrection keeps the shift's set-aside (#32)", () => {
  it("recalculates with the saved set-aside and fingerprints it", async () => {
    mocks.readSavedShift.mockResolvedValue(
      savedShift({
        setAsidePercent: 10,
        entries: savedShift().entries.map((e) => ({
          ...e,
          inSetAside: e.membershipId === "m-ben",
        })),
      }),
    );

    const state = await previewShiftCorrection({ status: "idle" }, correctionForm());

    expect(state.status === "ok" && state.rows.map((row) => row.cents)).toEqual([8100, 900]);
    expect(state).toMatchObject({ preview: "m-sam:1:8100|m-ben:0.5:900|set-aside:10:m-ben" });
  });
});
