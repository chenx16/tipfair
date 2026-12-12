import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { ShiftsList } from "./ShiftsList";

describe("ShiftsList (#31 AC1)", () => {
  it("lists each approved shift with its total, staff count and a Correct link", () => {
    render(
      <ShiftsList
        venueId="venue-a"
        shifts={[{ shiftId: "shift-2", date: "2026-12-11", totalCents: 10000, staffCount: 2 }]}
      />,
    );

    const table = screen.getByRole("table", { name: "Approved shifts" });
    expect(within(table).getByRole("row", { name: /2026-12-11/ })).toHaveTextContent(
      "2026-12-11$100.002",
    );
    expect(screen.getByRole("link", { name: "Correct the 2026-12-11 shift" })).toHaveAttribute(
      "href",
      "/venues/venue-a/shifts/shift-2/correct",
    );
  });

  it("says so when there are no approved shifts yet", () => {
    render(<ShiftsList venueId="venue-a" shifts={[]} />);

    expect(screen.getByText("No approved shifts yet.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
