import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import type { PreviewRow } from "@/server/shift-preview-state";
import { ShiftPreviewTable } from "./ShiftPreviewTable";

const ROWS: PreviewRow[] = [
  {
    membershipId: "m-sam",
    name: "Sam",
    role: "STAFF",
    hours: 5,
    points: 1,
    cents: 9000,
    leftoverCents: 0,
  },
  {
    membershipId: "m-bo",
    name: "Bo",
    role: "STAFF",
    hours: 5,
    points: 1,
    cents: 1000,
    leftoverCents: 0,
  },
];

describe("ShiftPreviewTable set-aside note (#32)", () => {
  it("says which role kept what share of the tips", () => {
    render(
      <ShiftPreviewTable
        rows={ROWS}
        setAside={{ staffRoleName: "Bar", percent: 10, cents: 1000, membershipIds: ["m-bo"] }}
      />,
    );

    expect(
      screen.getByText("Bar keeps 10% of the tips ($10.00), shared among Bar staff by the rule."),
    ).toBeInTheDocument();
  });

  it("shows no set-aside note without one", () => {
    render(<ShiftPreviewTable rows={ROWS} />);

    expect(screen.queryByText(/keeps .*% of the tips/)).not.toBeInTheDocument();
  });
});
