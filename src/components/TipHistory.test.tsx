import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { PeriodTotal } from "@/lib/history/tip-history";
import { TipHistory } from "./TipHistory";

const CAFE = { venueId: "v-cafe", venueName: "Demo Café" };
const BAR = { venueId: "v-bar", venueName: "Corner Bar" };

const WEEKLY: PeriodTotal[] = [
  { start: "2026-12-07", label: "Week of Dec 7, 2026", ...BAR, totalCents: 2500 },
  { start: "2026-12-07", label: "Week of Dec 7, 2026", ...CAFE, totalCents: 10001 },
  { start: "2026-11-16", label: "Week of Nov 16, 2026", ...CAFE, totalCents: 300 },
];
const MONTHLY: PeriodTotal[] = [
  { start: "2026-12-01", label: "December 2026", ...CAFE, totalCents: 123456 },
  { start: "2026-10-01", label: "October 2026", ...CAFE, totalCents: 700 },
];

function rowTexts(table: HTMLElement): (string | null)[] {
  return within(table)
    .getAllByRole("row")
    .map((row) => row.textContent);
}

describe("TipHistory (#30 AC1)", () => {
  it("shows weekly totals by default", () => {
    render(<TipHistory weekly={WEEKLY} monthly={MONTHLY} />);

    expect(screen.getByRole("button", { name: "Weekly" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Monthly" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(screen.getByRole("table", { name: "Tip history by week" })).toBeInTheDocument();
  });

  it("switches to monthly totals and back", () => {
    render(<TipHistory weekly={WEEKLY} monthly={MONTHLY} />);

    fireEvent.click(screen.getByRole("button", { name: "Monthly" }));

    expect(screen.getByRole("button", { name: "Monthly" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("table", { name: "Tip history by week" })).not.toBeInTheDocument();
    expect(rowTexts(screen.getByRole("table", { name: "Tip history by month" }))).toEqual([
      "MonthVenueTotal",
      "December 2026Demo Café$1,234.56",
      "October 2026Demo Café$7.00",
    ]);

    fireEvent.click(screen.getByRole("button", { name: "Weekly" }));
    expect(screen.getByRole("table", { name: "Tip history by week" })).toBeInTheDocument();
  });
});

describe("TipHistory venues (#70 AC2)", () => {
  it("shows the venue on each row, one row per venue per period", () => {
    render(<TipHistory weekly={WEEKLY} monthly={MONTHLY} />);

    expect(rowTexts(screen.getByRole("table", { name: "Tip history by week" }))).toEqual([
      "WeekVenueTotal",
      "Week of Dec 7, 2026Corner Bar$25.00",
      "Week of Dec 7, 2026Demo Café$100.01",
      "Week of Nov 16, 2026Demo Café$3.00",
    ]);
  });
});

describe("TipHistory with no shares (#70 AC3)", () => {
  it("shows a short message instead of an empty table", () => {
    render(<TipHistory weekly={[]} monthly={[]} />);

    expect(screen.getByText("No tips yet.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("shows the message for an empty month view while weeks have tips", () => {
    render(<TipHistory weekly={WEEKLY} monthly={[]} />);

    fireEvent.click(screen.getByRole("button", { name: "Monthly" }));

    expect(screen.getByText("No tips yet.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
