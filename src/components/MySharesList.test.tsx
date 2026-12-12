import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MySharesList } from "./MySharesList";

describe("MySharesList (#24 AC4)", () => {
  it("shows each approved share with its date and venue", () => {
    render(
      <MySharesList
        shares={[
          {
            shiftId: "s-2",
            venueName: "Demo Café",
            date: "2026-12-11",
            amountCents: 7500,
            leftoverCents: 0,
          },
          {
            shiftId: "s-1",
            venueName: "Demo Café",
            date: "2026-12-10",
            amountCents: 123456,
            leftoverCents: 0,
          },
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

  it("marks a share that got a leftover cent and explains the rule (#28 AC5)", () => {
    render(
      <MySharesList
        shares={[
          {
            shiftId: "s-2",
            venueName: "Demo Café",
            date: "2026-12-11",
            amountCents: 7501,
            leftoverCents: 1,
          },
          {
            shiftId: "s-1",
            venueName: "Demo Café",
            date: "2026-12-10",
            amountCents: 2500,
            leftoverCents: 0,
          },
        ]}
      />,
    );

    const table = screen.getByRole("table", { name: "Your approved shares" });
    const [, withCent, without] = within(table).getAllByRole("row");
    expect(withCent).toHaveTextContent("$75.01 +1¢ leftover");
    expect(without).not.toHaveTextContent("leftover");
    expect(
      screen.getByText(/Each leftover cent goes to the share with the largest remainder/),
    ).toBeInTheDocument();
  });

  it("shows no rule note when no share got a leftover cent (#28 AC5)", () => {
    render(
      <MySharesList
        shares={[
          {
            shiftId: "s-1",
            venueName: "Demo Café",
            date: "2026-12-10",
            amountCents: 2500,
            leftoverCents: 0,
          },
        ]}
      />,
    );

    expect(screen.queryByText(/largest remainder/)).not.toBeInTheDocument();
  });

  it("says so when there are no approved shares yet", () => {
    render(<MySharesList shares={[]} />);

    expect(screen.getByText("No approved shifts yet.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});

describe("MySharesList lists approved shifts with the share (#29 AC1)", () => {
  it("shows one entry per approved shift, each with its share in dollars", () => {
    render(
      <MySharesList
        shares={[
          {
            shiftId: "s-3",
            venueName: "Demo Café",
            date: "2026-12-12",
            amountCents: 4200,
            leftoverCents: 0,
          },
          {
            shiftId: "s-2",
            venueName: "Corner Bar",
            date: "2026-12-11",
            amountCents: 1999,
            leftoverCents: 0,
          },
        ]}
      />,
    );

    const table = screen.getByRole("table", { name: "Your approved shares" });
    expect(within(table).getByRole("cell", { name: "2026-12-12" })).toBeInTheDocument();
    expect(within(table).getByRole("cell", { name: "2026-12-11" })).toBeInTheDocument();
    expect(within(table).getByText("$42.00")).toBeInTheDocument();
    expect(within(table).getByText("$19.99")).toBeInTheDocument();
  });
});
