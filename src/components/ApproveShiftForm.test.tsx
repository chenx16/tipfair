import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ApproveState } from "@/server/shifts/approve-state";
import { ApproveShiftForm } from "./ApproveShiftForm";

const mocks = vi.hoisted(() => ({ approveShift: vi.fn() }));
vi.mock("@/server/shifts/approve-shift", () => ({ approveShift: mocks.approveShift }));

const VALUES = {
  venueId: "venue-a",
  date: "2026-12-11",
  total: "100.00",
  entries: [{ membershipId: "m-sam", hours: "6" }],
};
const KEY = "k".repeat(43);

function renderForm(): void {
  render(
    <ApproveShiftForm
      values={VALUES}
      ruleType="HOURS_X_POINTS"
      preview="m-sam:1:10000"
      approvalKey={KEY}
    />,
  );
}

beforeEach(() => mocks.approveShift.mockReset());

describe("ApproveShiftForm (#46 AC5)", () => {
  it("sends the preview's approval key with the approve", async () => {
    mocks.approveShift.mockResolvedValue({
      status: "approved",
      shiftId: "s-1",
    } satisfies ApproveState);
    renderForm();

    fireEvent.click(screen.getByRole("button", { name: "Approve split" }));

    await screen.findByRole("status");
    const formData = mocks.approveShift.mock.calls[0][1] as FormData;
    expect(formData.get("approvalKey")).toBe(KEY);
  });

  it("says the shift is approved", async () => {
    mocks.approveShift.mockResolvedValue({
      status: "approved",
      shiftId: "s-1",
    } satisfies ApproveState);
    renderForm();

    fireEvent.click(screen.getByRole("button", { name: "Approve split" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Shift approved. Staff can now see their shares.",
    );
  });

  it("says so when this shift was already approved (a replay saved nothing new)", async () => {
    mocks.approveShift.mockResolvedValue({
      status: "approved",
      shiftId: "s-1",
      alreadyApproved: true,
    } satisfies ApproveState);
    renderForm();

    fireEvent.click(screen.getByRole("button", { name: "Approve split" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "This shift was already approved. Staff can see their shares.",
    );
  });
});
