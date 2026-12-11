// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, NotSignedInError } from "../auth/role-guard";
import { approveShift } from "./approve-shift";
import type { RosterMember } from "./shift-roster";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  listShiftRoster: vi.fn(),
  createShift: vi.fn(),
}));

vi.mock("../auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("./shift-roster", () => ({ listShiftRoster: mocks.listShiftRoster }));
vi.mock("../prisma", () => ({
  getPrisma: () => ({ shift: { create: mocks.createShift } }),
}));

const ROSTER: RosterMember[] = [
  { membershipId: "m-sam", name: "Sam Server", staffRoleName: "Server", points: 1 },
  { membershipId: "m-ben", name: "Ben Busser", staffRoleName: "Busser", points: 0.5 },
];

interface Row {
  membershipId: string;
  hours: string;
}

const SAM_AND_BEN: Row[] = [
  { membershipId: "m-sam", hours: "6" },
  { membershipId: "m-ben", hours: "4" },
];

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
