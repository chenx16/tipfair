import { describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MySharesList } from "./MySharesList";

/** The table's rows without the breakdown rows (#29), which hold a <details> (role group). */
function shareRows(table: HTMLElement): HTMLElement[] {
  return within(table)
    .getAllByRole("row")
    .filter((row) => within(row).queryByRole("group") === null);
}

/** Breakdown fields the existing fixtures don't care about (#29). */
const BREAKDOWN = {
  totalCents: 10000,
  hours: 6,
  points: 1,
  weight: "6.00",
  totalWeight: "8.00",
  setAsidePercent: null,
  inSetAside: false,
};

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
            ...BREAKDOWN,
          },
          {
            shiftId: "s-1",
            venueName: "Demo Café",
            date: "2026-12-10",
            amountCents: 123456,
            leftoverCents: 0,
            ...BREAKDOWN,
          },
        ]}
      />,
    );

    const table = screen.getByRole("table", { name: "Your approved shares" });
    expect(shareRows(table).map((row) => row.textContent)).toEqual([
      "DateVenueShare",
      "2026-12-11Demo Café$75.00",
      "2026-12-10Demo Café$1,234.56",
    ]);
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
            ...BREAKDOWN,
          },
          {
            shiftId: "s-1",
            venueName: "Demo Café",
            date: "2026-12-10",
            amountCents: 2500,
            leftoverCents: 0,
            ...BREAKDOWN,
          },
        ]}
      />,
    );

    const table = screen.getByRole("table", { name: "Your approved shares" });
    const [, withCent, without] = shareRows(table);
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
            ...BREAKDOWN,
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
            ...BREAKDOWN,
          },
          {
            shiftId: "s-2",
            venueName: "Corner Bar",
            date: "2026-12-11",
            amountCents: 1999,
            leftoverCents: 0,
            ...BREAKDOWN,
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

describe("MySharesList breakdown per shift (#29 AC2)", () => {
  it("shows total tips, hours, points, weight / total weight and share for each shift", () => {
    render(
      <MySharesList
        shares={[
          {
            shiftId: "s-1",
            venueName: "Demo Café",
            date: "2026-12-11",
            amountCents: 7501,
            leftoverCents: 1,
            totalCents: 10001,
            hours: 6,
            points: 1,
            weight: "6.00",
            totalWeight: "8.00",
            setAsidePercent: null,
            inSetAside: false,
          },
        ]}
      />,
    );

    const row = screen.getByRole("row", {
      name: "Breakdown of your 2026-12-11 share at Demo Café",
    });
    expect(row).toHaveTextContent(
      "Total tips$100.01Your hours6Your points1Your weight / total weight6.00 / 8.00Your share$75.01 of $100.01",
    );
  });

  it("keeps the breakdown closed until the staff member opens it", () => {
    render(
      <MySharesList
        shares={[
          {
            shiftId: "s-1",
            venueName: "Demo Café",
            date: "2026-12-11",
            amountCents: 7500,
            leftoverCents: 0,
            ...BREAKDOWN,
          },
        ]}
      />,
    );

    const row = screen.getByRole("row", {
      name: "Breakdown of your 2026-12-11 share at Demo Café",
    });
    const details = within(row).getByRole("group");
    expect(details).not.toHaveAttribute("open");
    fireEvent.click(within(row).getByText("Breakdown"));
    expect(details).toHaveAttribute("open");
  });

  it("says the weight was not recorded for a shift approved before the rule was saved", () => {
    render(
      <MySharesList
        shares={[
          {
            shiftId: "s-1",
            venueName: "Demo Café",
            date: "2026-12-11",
            amountCents: 7500,
            leftoverCents: 0,
            ...BREAKDOWN,
            weight: null,
            totalWeight: null,
          },
        ]}
      />,
    );

    const row = screen.getByRole("row", {
      name: "Breakdown of your 2026-12-11 share at Demo Café",
    });
    expect(row).toHaveTextContent("Your weight / total weightNot recorded for this shift");
  });
});

describe("MySharesList breakdown with a set-aside (#32)", () => {
  function renderShare(inSetAside: boolean): void {
    render(
      <MySharesList
        shares={[
          {
            shiftId: "s-1",
            venueName: "Demo Café",
            date: "2026-12-11",
            amountCents: inSetAside ? 1000 : 9000,
            leftoverCents: 0,
            ...BREAKDOWN,
            weight: inSetAside ? "2.00" : "6.00",
            totalWeight: inSetAside ? "2.00" : "6.00",
            setAsidePercent: 10,
            inSetAside,
          },
        ]}
      />,
    );
  }

  it("tells a member of the set-aside role that their weight is out of their role's total", () => {
    renderShare(true);

    const row = screen.getByRole("row", {
      name: "Breakdown of your 2026-12-11 share at Demo Café",
    });
    expect(row).toHaveTextContent(
      "10% of this shift's tips was set aside for your role; your weight is out of your role's total.",
    );
  });

  it("tells everyone else that 10% went to another role first", () => {
    renderShare(false);

    const row = screen.getByRole("row", {
      name: "Breakdown of your 2026-12-11 share at Demo Café",
    });
    expect(row).toHaveTextContent(
      "10% of this shift's tips was set aside for another role; your weight is out of everyone else's total.",
    );
  });

  it("says nothing about a set-aside when there was none", () => {
    renderShare(false);
    cleanup();
    render(
      <MySharesList
        shares={[
          {
            shiftId: "s-1",
            venueName: "Demo Café",
            date: "2026-12-11",
            amountCents: 7500,
            leftoverCents: 0,
            ...BREAKDOWN,
          },
        ]}
      />,
    );

    expect(screen.queryByText(/set aside/)).not.toBeInTheDocument();
  });
});

describe("MySharesList with filters (#72 AC4)", () => {
  it("says no shares match, with a Clear filters link, when a filter finds nothing", () => {
    render(<MySharesList shares={[]} filtered />);

    expect(screen.getByText("No shares match these filters.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Clear filters" })).toHaveAttribute(
      "href",
      "/dashboard",
    );
    expect(screen.queryByText("No approved shifts yet.")).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
