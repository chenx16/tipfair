import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MySharesList } from "./MySharesList";

describe("MySharesList (#24 AC4)", () => {
  it("shows each approved share with its date and venue", () => {
    render(
      <MySharesList
        shares={[
          { shiftId: "s-2", venueName: "Demo Café", date: "2026-12-11", amountCents: 7500 },
          { shiftId: "s-1", venueName: "Demo Café", date: "2026-12-10", amountCents: 123456 },
        ]}
      />,
    );

    const table = screen.getByRole("table", { name: "Your approved shares" });
    expect(
      within(table)
        .getAllByRole("row")
        .map((row) => row.textContent),
    ).toEqual(["DateVenueShare", "2026-12-11Demo Café$75.00", "2026-12-10Demo Café$1,234.56"]);
  });

  it("says so when there are no approved shares yet", () => {
    render(<MySharesList shares={[]} />);

    expect(screen.getByText("No approved shifts yet.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
