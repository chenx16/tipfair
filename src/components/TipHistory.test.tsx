import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { PeriodTotal } from "@/lib/history/tip-history";
import { TipHistory } from "./TipHistory";

const WEEKLY: PeriodTotal[] = [
  { start: "2026-12-07", label: "Week of Dec 7, 2026", totalCents: 10001 },
  { start: "2026-11-30", label: "Week of Nov 30, 2026", totalCents: 0 },
];
const MONTHLY: PeriodTotal[] = [
  { start: "2026-12-01", label: "December 2026", totalCents: 123456 },
  { start: "2026-11-01", label: "November 2026", totalCents: 0 },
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
    const table = screen.getByRole("table", { name: "Tip history by week" });
    expect(rowTexts(table)).toEqual([
      "WeekTotal",
      "Week of Dec 7, 2026$100.01",
      "Week of Nov 30, 2026$0.00",
    ]);
  });

  it("switches to monthly totals and back", () => {
    render(<TipHistory weekly={WEEKLY} monthly={MONTHLY} />);

    fireEvent.click(screen.getByRole("button", { name: "Monthly" }));

    expect(screen.getByRole("button", { name: "Monthly" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("table", { name: "Tip history by week" })).not.toBeInTheDocument();
    expect(rowTexts(screen.getByRole("table", { name: "Tip history by month" }))).toEqual([
      "MonthTotal",
      "December 2026$1,234.56",
      "November 2026$0.00",
    ]);

    fireEvent.click(screen.getByRole("button", { name: "Weekly" }));
    expect(screen.getByRole("table", { name: "Tip history by week" })).toBeInTheDocument();
  });
});

describe("TipHistory empty periods (#30 AC3)", () => {
  it("shows $0.00 for a period with no shifts", () => {
    render(<TipHistory weekly={WEEKLY} monthly={MONTHLY} />);

    const table = screen.getByRole("table", { name: "Tip history by week" });
    expect(within(table).getByRole("row", { name: /Week of Nov 30, 2026/ })).toHaveTextContent(
      "$0.00",
    );
  });
});
