import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { AuditEntry } from "@/server/audit/list-audit-log";
import { AuditLogTable } from "./AuditLogTable";

const CORRECTION: AuditEntry = {
  id: "a-2",
  at: "2026-12-12T09:30:00.000Z",
  who: "manager@example.com",
  action: "shift.corrected",
  entityType: "Shift",
  entityId: "shift-1",
  before: '{"totalCents":10000}',
  after: '{"totalCents":9000}',
  reason: "Recount",
  summary: {
    title: "Shift corrected",
    subject: "Shift on 2026-12-12",
    lines: ["Total tips: $100.00 → $90.00", "Sam Server: 6h, $100.00 → 6h, $90.00"],
  },
};

/** The cells' text, with the collapsed raw data left out. */
function cellTexts(row: HTMLElement): (string | null)[] {
  return within(row)
    .getAllByRole("cell")
    .map((cell) => {
      const copy = cell.cloneNode(true) as HTMLElement;
      copy.querySelectorAll("details").forEach((details) => details.remove());
      return copy.textContent;
    });
}

describe("AuditLogTable (#31 AC3, #75 AC3)", () => {
  it("shows when, who, what, a readable change and the reason for each row", () => {
    render(<AuditLogTable entries={[CORRECTION]} />);

    const table = screen.getByRole("table", { name: "Audit log" });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((th) => th.textContent),
    ).toEqual(["When (UTC)", "Who", "What", "Change", "Reason"]);
    const row = within(table).getByRole("row", { name: /Shift corrected/ });
    expect(cellTexts(row)).toEqual([
      "2026-12-12 09:30",
      "manager@example.com",
      "Shift corrected · Shift on 2026-12-12",
      "Total tips: $100.00 → $90.00Sam Server: 6h, $100.00 → 6h, $90.00",
      "Recount",
    ]);
    expect(
      within(row)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual(["Total tips: $100.00 → $90.00", "Sam Server: 6h, $100.00 → 6h, $90.00"]);
  });

  it("keeps the stored before and after JSON under a collapsed Raw data toggle", () => {
    render(<AuditLogTable entries={[CORRECTION]} />);

    const raw = screen.getByText("Raw data").closest("details")!;
    expect(raw).not.toHaveAttribute("open");
    fireEvent.click(screen.getByText("Raw data"));
    expect(raw).toHaveTextContent('Before: {"totalCents":10000}After: {"totalCents":9000}');
  });

  it("shows two identical lines (members with the same name) without a duplicate-key warning", () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const line = "Alex Server: 6h, $10.00 → 6h, $11.00";
    render(
      <AuditLogTable
        entries={[{ ...CORRECTION, summary: { ...CORRECTION.summary!, lines: [line, line] } }]}
      />,
    );

    expect(screen.getAllByText(line)).toHaveLength(2);
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it("says so when a change left nothing to list", () => {
    render(
      <AuditLogTable
        entries={[{ ...CORRECTION, summary: { ...CORRECTION.summary!, lines: [] } }]}
      />,
    );

    expect(screen.getByText("No field changed.")).toBeInTheDocument();
  });

  it("falls back to the raw action and JSON when there is no summary", () => {
    render(
      <AuditLogTable
        entries={[
          { ...CORRECTION, action: "venue.renamed", before: null, reason: null, summary: null },
        ]}
      />,
    );

    const row = screen.getByRole("row", { name: /venue\.renamed/ });
    expect(cellTexts(row)).toEqual([
      "2026-12-12 09:30",
      "manager@example.com",
      "venue.renamed Shift shift-1",
      'Before: —After: {"totalCents":9000}',
      "—",
    ]);
    expect(screen.queryByText("Raw data")).not.toBeInTheDocument();
  });

  it("says so when the log is empty", () => {
    render(<AuditLogTable entries={[]} />);

    expect(screen.getByText("No changes recorded yet.")).toBeInTheDocument();
  });
});

describe("AuditLogTable is read-only (#31 AC4)", () => {
  it("offers no buttons, forms or inputs to edit or delete rows", () => {
    const { container } = render(<AuditLogTable entries={[CORRECTION]} />);

    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(container.querySelectorAll("form, input, textarea, select")).toHaveLength(0);
  });
});
