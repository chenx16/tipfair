import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { RosterMember } from "@/server/shifts/shift-roster";
import { ShiftPreviewForm } from "./ShiftPreviewForm";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  listShiftRoster: vi.fn(),
  createShift: vi.fn(),
}));

vi.mock("@/server/auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("@/server/shifts/shift-roster", () => ({
  listShiftRoster: mocks.listShiftRoster,
  // Approve reads the roster inside its transaction (#61).
  readShiftRoster: () => mocks.listShiftRoster(),
}));
vi.mock("@/server/prisma", () => {
  const db = {
    // No shift has used the preview's approval key yet (#46).
    shift: { create: mocks.createShift, findUnique: async () => null },
    // No saved pooling rule: the venue uses the default (HOURS_X_POINTS). #26
    poolingRule: { findUnique: async () => null },
    // Approve locks the venue row, then reads and saves in one transaction (#61).
    $queryRaw: async () => [],
    membership: { findUnique: async () => ({ role: "MANAGER" }) },
    $transaction: (fn: (tx: unknown) => Promise<unknown>) => fn(db),
  };
  return { getPrisma: () => db };
});

const ROSTER: RosterMember[] = [
  {
    membershipId: "m-sam",
    role: "STAFF",
    name: "Sam Server",
    staffRoleId: "sr-server",
    staffRoleName: "Server",
    points: 1,
    supervisor: false,
  },
  {
    membershipId: "m-ben",
    role: "STAFF",
    name: "Ben Busser",
    staffRoleId: "sr-busser",
    staffRoleName: "Busser",
    points: 0.5,
    supervisor: false,
  },
  {
    membershipId: "m-cy",
    role: "STAFF",
    name: "Cy",
    staffRoleId: null,
    staffRoleName: null,
    points: 1,
    supervisor: false,
  },
];

beforeEach(() => {
  mocks.requireRole.mockReset();
  mocks.listShiftRoster.mockReset();
  mocks.createShift.mockReset();
  mocks.createShift.mockResolvedValue({ id: "shift-1" });
  mocks.requireRole.mockResolvedValue({ userId: "u-mgr", venueId: "venue-a", role: "MANAGER" });
  mocks.listShiftRoster.mockResolvedValue(ROSTER);
});

function renderForm(roster: RosterMember[] = ROSTER): void {
  render(<ShiftPreviewForm venueId="venue-a" roster={roster} defaultDate="2026-12-11" />);
}

function change(label: string, value: string): void {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function submit(): void {
  fireEvent.click(screen.getByRole("button", { name: "Preview split" }));
}

function fillSamAndBen(): void {
  change("Total tips ($)", "100.00");
  change("Staff 1", "m-sam");
  change("Staff 1 hours", "6");
  change("Staff 2", "m-ben");
  change("Staff 2 hours", "4");
}

describe("ShiftPreviewForm (#24)", () => {
  describe("picking staff (AC1)", () => {
    it("offers the venue's staff in a list instead of free-text names, roles or points", () => {
      renderForm();

      const staff1 = screen.getByRole("combobox", { name: "Staff 1" });
      expect(
        within(staff1)
          .getAllByRole("option")
          .map((o) => o.textContent),
      ).toEqual(["Choose staff…", "Sam Server · Server", "Ben Busser · Busser", "Cy"]);
      expect(screen.queryByLabelText("Staff 1 name")).not.toBeInTheDocument();
      expect(screen.queryByLabelText("Staff 1 role")).not.toBeInTheDocument();
      expect(screen.queryByLabelText("Staff 1 points")).not.toBeInTheDocument();
    });

    it("has a shift date pre-filled with today", () => {
      renderForm();

      expect(screen.getByLabelText("Shift date")).toHaveValue("2026-12-11");
    });

    it("explains when the venue has no staff yet", () => {
      renderForm([]);

      expect(screen.getByText(/no staff members yet/i)).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Preview split" })).not.toBeInTheDocument();
    });
  });

  describe("preview (AC2)", () => {
    it("shows a preview table using the roster's role points; shares add up to the total", async () => {
      renderForm();
      fillSamAndBen();

      submit();

      const table = await screen.findByRole("table", { name: "Split preview" });
      expect(
        within(table)
          .getAllByRole("row")
          .map((row) => row.textContent),
      ).toEqual([
        "NameHoursPointsShare",
        "Sam Server61$75.00",
        "Ben Busser40.5$25.00",
        "Total$100.00",
      ]);
      expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER", "MANAGER"]);
    });

    it("keeps the submitted values in the form after previewing", async () => {
      renderForm();
      fillSamAndBen();

      submit();

      await screen.findByRole("table", { name: "Split preview" });
      expect(screen.getByLabelText("Total tips ($)")).toHaveValue("100.00");
      expect(screen.getByLabelText("Staff 2")).toHaveValue("m-ben");
      expect(screen.getByLabelText("Staff 2 hours")).toHaveValue("4");
    });

    it("shows field-level errors next to invalid inputs", async () => {
      renderForm();
      fillSamAndBen();
      change("Total tips ($)", "abc");
      change("Staff 2", "");

      submit();

      expect(await screen.findByText("Choose a staff member")).toBeInTheDocument();
      expect(screen.getByLabelText("Staff 2")).toHaveAttribute("aria-invalid", "true");
      expect(screen.getByLabelText("Total tips ($)")).toHaveAccessibleDescription(
        "Enter an amount like 123.45",
      );
      expect(screen.queryByRole("table")).not.toBeInTheDocument();
    });

    it("shows a clear error instead of a table when access is refused", async () => {
      mocks.requireRole.mockRejectedValue(new Error("Forbidden"));
      renderForm();
      fillSamAndBen();

      submit();

      expect(await screen.findByRole("alert")).toHaveTextContent(/can't manage shifts/i);
      expect(screen.queryByRole("table")).not.toBeInTheDocument();
    });

    it("adds and removes staff rows", async () => {
      renderForm();
      fireEvent.click(screen.getByRole("button", { name: "Add staff" }));
      change("Total tips ($)", "90");
      change("Staff 1", "m-sam");
      change("Staff 1 hours", "5");
      change("Staff 2", "m-cy");
      change("Staff 2 hours", "5");
      change("Staff 3", "m-ben");
      change("Staff 3 hours", "5");

      fireEvent.click(screen.getByRole("button", { name: "Remove staff 2" }));
      submit();

      const table = await screen.findByRole("table", { name: "Split preview" });
      expect(within(table).queryByText("Cy")).not.toBeInTheDocument();
      expect(within(table).getByRole("row", { name: /Sam Server/ })).toHaveTextContent("$60.00");
      expect(within(table).getByRole("row", { name: /Ben Busser/ })).toHaveTextContent("$30.00");
    });
  });

  describe("approve (AC3)", () => {
    function approveButton(): HTMLElement | null {
      return screen.queryByRole("button", { name: "Approve split" });
    }

    it("offers Approve only after a valid preview", async () => {
      renderForm();
      expect(approveButton()).not.toBeInTheDocument();

      fillSamAndBen();
      submit();

      await screen.findByRole("table", { name: "Split preview" });
      expect(approveButton()).toBeInTheDocument();
    });

    it("approves exactly the previewed values, even if the form was edited afterwards", async () => {
      renderForm();
      fillSamAndBen();
      submit();
      await screen.findByRole("table", { name: "Split preview" });
      change("Total tips ($)", "999.00");

      fireEvent.click(approveButton()!);

      expect(await screen.findByRole("status")).toHaveTextContent(
        "Shift approved. Staff can now see their shares.",
      );
      expect(mocks.createShift).toHaveBeenCalledTimes(1);
      expect(mocks.createShift.mock.calls[0][0].data.totalCents).toBe(10000);
      expect(approveButton()).not.toBeInTheDocument();
    });

    it("shows the error when approving is refused", async () => {
      renderForm();
      fillSamAndBen();
      submit();
      await screen.findByRole("table", { name: "Split preview" });
      mocks.requireRole.mockRejectedValue(new Error("Forbidden"));

      fireEvent.click(approveButton()!);

      expect(await screen.findByRole("alert")).toHaveTextContent(/can't manage shifts/i);
      expect(mocks.createShift).not.toHaveBeenCalled();
    });
  });

  describe("Export CSV", () => {
    const createObjectURL = vi.fn<typeof URL.createObjectURL>(() => "blob:split-csv");
    const revokeObjectURL = vi.fn<typeof URL.revokeObjectURL>();

    beforeEach(() => {
      URL.createObjectURL = createObjectURL;
      URL.revokeObjectURL = revokeObjectURL;
    });

    afterEach(() => {
      vi.restoreAllMocks();
      createObjectURL.mockClear();
      revokeObjectURL.mockClear();
    });

    /** jsdom's Blob has no .text(); read it through FileReader instead. */
    function readBlob(blob: Blob): Promise<string> {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsText(blob);
      });
    }

    function exportButton(): HTMLElement {
      return screen.getByRole("button", { name: "Export CSV" });
    }

    it("downloads the preview as shift-split.csv", async () => {
      const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
      renderForm();
      fillSamAndBen();
      submit();
      await screen.findByRole("table", { name: "Split preview" });

      fireEvent.click(exportButton());

      expect(click).toHaveBeenCalledTimes(1);
      const anchor = click.mock.contexts[0] as HTMLAnchorElement;
      expect(anchor.download).toBe("shift-split.csv");
      const blob = createObjectURL.mock.calls[0][0] as Blob;
      expect(await readBlob(blob)).toBe(
        "name,role,hours,tips\r\nSam Server,STAFF,6,75.00\r\nBen Busser,STAFF,4,25.00\r\n",
      );
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:split-csv");
    });

    it("disables Export CSV before any preview", () => {
      renderForm();

      expect(exportButton()).toBeDisabled();
    });

    it("enables Export CSV after a successful preview", async () => {
      renderForm();
      fillSamAndBen();
      submit();

      await screen.findByRole("table", { name: "Split preview" });
      expect(exportButton()).toBeEnabled();
    });
  });
});

describe("ShiftPreviewForm shows the leftover-cent rule (#28 AC4)", () => {
  function fillSamAndBenWith(total: string): void {
    change("Total tips ($)", total);
    change("Staff 1", "m-sam");
    change("Staff 1 hours", "6");
    change("Staff 2", "m-ben");
    change("Staff 2 hours", "4");
  }

  it("marks who got a leftover cent and explains the rule", async () => {
    renderForm();
    fillSamAndBenWith("100.01"); // 7500.75¢ and 2500.25¢: the 1 cent left over goes to Sam
    submit();

    const table = await screen.findByRole("table", { name: "Split preview" });
    expect(within(table).getByRole("row", { name: /Sam Server/ })).toHaveTextContent("+1¢");
    expect(within(table).getByRole("row", { name: /Ben Busser/ })).not.toHaveTextContent("+1¢");
    expect(
      screen.getByText(
        /Rounding down left 1¢\. Each leftover cent goes to the share with the largest remainder/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/ties go in a fixed order \(by member id\)/)).toBeInTheDocument();
  });

  it("shows no marker or note when nothing was left over", async () => {
    renderForm();
    fillSamAndBenWith("100.00");
    submit();

    const table = await screen.findByRole("table", { name: "Split preview" });
    expect(table).not.toHaveTextContent("+1¢");
    expect(screen.queryByText(/Rounding down left/)).not.toBeInTheDocument();
  });
});
