import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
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
};

describe("AuditLogTable (#31 AC3)", () => {
  it("shows when, who, what, before, after and reason for each row", () => {
    render(<AuditLogTable entries={[CORRECTION]} />);

    const table = screen.getByRole("table", { name: "Audit log" });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((th) => th.textContent),
    ).toEqual(["When (UTC)", "Who", "What", "Before", "After", "Reason"]);
    expect(within(table).getByRole("row", { name: /shift\.corrected/ })).toHaveTextContent(
      '2026-12-12 09:30manager@example.comshift.corrected Shift shift-1{"totalCents":10000}{"totalCents":9000}Recount',
    );
  });

  it("shows a dash for a missing before, after or reason", () => {
    render(<AuditLogTable entries={[{ ...CORRECTION, before: null, reason: null }]} />);

    const row = screen.getByRole("row", { name: /shift\.corrected/ });
    expect(
      within(row)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual([
      "2026-12-12 09:30",
      "manager@example.com",
      "shift.corrected Shift shift-1",
      "—",
      '{"totalCents":9000}',
      "—",
    ]);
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
