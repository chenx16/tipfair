import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { ShareFilters } from "./ShareFilters";

const NO_VALUES = { from: "", to: "", venue: "", min: "", max: "" };
const VENUES = [
  { venueId: "v-cafe", venueName: "Demo Café" },
  { venueId: "v-bar", venueName: "Corner Bar" },
];

describe("ShareFilters (#72 AC3)", () => {
  it("is a GET form to the dashboard with date, venue and amount fields", () => {
    render(<ShareFilters values={NO_VALUES} errors={{}} venues={VENUES} />);

    const form = screen.getByRole("form", { name: "Filter your shares" });
    expect(form).toHaveAttribute("method", "get");
    expect(form).toHaveAttribute("action", "/dashboard");
    expect(within(form).getByLabelText("From")).toHaveAttribute("name", "from");
    expect(within(form).getByLabelText("From")).toHaveAttribute("type", "date");
    expect(within(form).getByLabelText("To")).toHaveAttribute("name", "to");
    expect(within(form).getByLabelText("Venue")).toHaveAttribute("name", "venue");
    expect(within(form).getByLabelText("Min $")).toHaveAttribute("name", "min");
    expect(within(form).getByLabelText("Max $")).toHaveAttribute("name", "max");
    expect(within(form).getByRole("button", { name: "Filter" })).toHaveAttribute("type", "submit");
  });

  it("lists All venues first, then the caller's venues by id", () => {
    render(<ShareFilters values={NO_VALUES} errors={{}} venues={VENUES} />);

    const options = within(screen.getByLabelText("Venue")).getAllByRole("option");
    expect(options.map((o) => [o.textContent, o.getAttribute("value")])).toEqual([
      ["All venues", ""],
      ["Demo Café", "v-cafe"],
      ["Corner Bar", "v-bar"],
    ]);
    expect(screen.getByLabelText("Venue")).toHaveValue("");
  });

  it("keeps the current values in the fields", () => {
    render(
      <ShareFilters
        values={{ from: "2026-12-01", to: "2026-12-13", venue: "v-bar", min: "100", max: "300.5" }}
        errors={{}}
        venues={VENUES}
      />,
    );

    expect(screen.getByLabelText("From")).toHaveValue("2026-12-01");
    expect(screen.getByLabelText("To")).toHaveValue("2026-12-13");
    expect(screen.getByLabelText("Venue")).toHaveValue("v-bar");
    expect(screen.getByLabelText("Min $")).toHaveValue("100");
    expect(screen.getByLabelText("Max $")).toHaveValue("300.5");
  });

  it("shows a Clear filters link to the unfiltered dashboard only when a filter is set", () => {
    const { rerender } = render(<ShareFilters values={NO_VALUES} errors={{}} venues={VENUES} />);
    expect(screen.queryByRole("link", { name: "Clear filters" })).not.toBeInTheDocument();

    rerender(<ShareFilters values={{ ...NO_VALUES, min: "5" }} errors={{}} venues={VENUES} />);
    expect(screen.getByRole("link", { name: "Clear filters" })).toHaveAttribute(
      "href",
      "/dashboard",
    );
  });

  it("shows each field's error next to it and marks the field invalid", () => {
    render(
      <ShareFilters
        values={{ ...NO_VALUES, min: "abc", to: "2026-12-01", from: "2026-12-13" }}
        errors={{ min: "Enter an amount like 12.50", to: "To must be on or after From" }}
        venues={VENUES}
      />,
    );

    expect(screen.getByLabelText("Min $")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Min $")).toHaveAccessibleDescription(
      "Enter an amount like 12.50",
    );
    expect(screen.getByLabelText("To")).toHaveAccessibleDescription("To must be on or after From");
    expect(screen.getByLabelText("From")).not.toHaveAttribute("aria-invalid");
  });
});
