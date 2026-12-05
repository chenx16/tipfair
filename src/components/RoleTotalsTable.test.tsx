import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { RoleTotalsTable } from "./RoleTotalsTable";

function renderedRows(): (string | null)[] {
  const table = screen.getByRole("table", { name: "Totals by role" });
  return within(table)
    .getAllByRole("row")
    .map((row) => row.textContent);
}

describe("RoleTotalsTable", () => {
  it("renders one row per role with its total in dollars", () => {
    render(
      <RoleTotalsTable
        totals={[
          { role: "STAFF", cents: 1234567 },
          { role: "Busser", cents: 5 },
        ]}
      />,
    );

    expect(renderedRows()).toEqual(["RoleTotal", "STAFF$12,345.67", "Busser$0.05"]);
  });

  it("does not render rows for roles absent from the shift", () => {
    render(<RoleTotalsTable totals={[{ role: "STAFF", cents: 10000 }]} />);

    expect(renderedRows()).toEqual(["RoleTotal", "STAFF$100.00"]);
    expect(screen.queryByRole("rowheader", { name: "MANAGER" })).not.toBeInTheDocument();
    expect(screen.queryByRole("rowheader", { name: "OWNER" })).not.toBeInTheDocument();
  });
});
