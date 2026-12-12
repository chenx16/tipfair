import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { savedShift } from "@/server/shifts/correction-test-helpers";
import { CorrectShiftForm } from "./CorrectShiftForm";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  readSavedShift: vi.fn(),
  shiftUpdate: vi.fn(),
  auditCreate: vi.fn(),
}));

// The real server actions run, over a mocked database (as in ShiftPreviewForm.test).
vi.mock("@/server/auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("@/server/shifts/saved-shift", () => ({ readSavedShift: mocks.readSavedShift }));
vi.mock("@/server/venues/venue-lock", () => ({ lockVenueRow: async () => undefined }));
vi.mock("next/cache", () => ({ refresh: () => undefined }));
vi.mock("@/server/prisma", () => {
  const tx = {
    membership: { findUnique: async () => ({ role: "MANAGER" }) },
    shift: { update: mocks.shiftUpdate },
    shiftEntry: { update: async () => ({}) },
    shiftShare: { update: async () => ({}) },
    auditLog: { create: mocks.auditCreate },
  };
  return {
    getPrisma: () => ({ $transaction: (fn: (db: typeof tx) => Promise<unknown>) => fn(tx) }),
  };
});

beforeEach(() => {
  mocks.requireRole.mockReset();
  mocks.readSavedShift.mockReset();
  mocks.shiftUpdate.mockReset();
  mocks.auditCreate.mockReset();
  mocks.requireRole.mockResolvedValue({ venueId: "venue-a", userId: "u-mgr", role: "MANAGER" });
  mocks.readSavedShift.mockResolvedValue(savedShift());
});

function renderForm(): void {
  render(<CorrectShiftForm venueId="venue-a" shift={savedShift()} />);
}

function change(label: string, value: string): void {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe("CorrectShiftForm (#31 AC1)", () => {
  it("starts from the saved total and each staff member's saved hours", () => {
    renderForm();

    expect(screen.getByLabelText("Total tips ($)")).toHaveValue("100.00");
    expect(screen.getByLabelText("Sam Server hours")).toHaveValue("6");
    expect(screen.getByLabelText("Ben Busser hours")).toHaveValue("4");
  });

  it("previews the recalculated split before anything is saved", async () => {
    renderForm();
    change("Total tips ($)", "90.00");
    change("Ben Busser hours", "6");
    fireEvent.click(screen.getByRole("button", { name: "Preview correction" }));

    const table = await screen.findByRole("table", { name: "Split preview" });
    expect(within(table).getByRole("row", { name: /Sam Server/ })).toHaveTextContent("$60.00");
    expect(within(table).getByRole("row", { name: /Ben Busser/ })).toHaveTextContent("$30.00");
    expect(mocks.shiftUpdate).not.toHaveBeenCalled();
  });

  it("saves the correction with a reason and confirms it", async () => {
    renderForm();
    change("Total tips ($)", "90.00");
    change("Ben Busser hours", "6");
    fireEvent.click(screen.getByRole("button", { name: "Preview correction" }));
    await screen.findByRole("table", { name: "Split preview" });

    change("Reason for the correction", "Ben stayed until close");
    fireEvent.click(screen.getByRole("button", { name: "Save correction" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Correction saved. Staff now see the new shares.",
    );
    await waitFor(() => expect(mocks.auditCreate).toHaveBeenCalledTimes(1));
    expect(mocks.auditCreate.mock.calls[0][0].data.reason).toBe("Ben stayed until close");
  });

  it("does not save without a reason", async () => {
    renderForm();
    change("Total tips ($)", "90.00");
    fireEvent.click(screen.getByRole("button", { name: "Preview correction" }));
    await screen.findByRole("table", { name: "Split preview" });

    fireEvent.click(screen.getByRole("button", { name: "Save correction" }));

    expect(await screen.findByText(/Enter a reason for the correction/)).toBeInTheDocument();
    expect(mocks.shiftUpdate).not.toHaveBeenCalled();
  });
});
