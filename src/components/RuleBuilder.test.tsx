import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { BuilderRole, RuleDraft } from "@/lib/rules/rule-builder";
import { RuleBuilder } from "./RuleBuilder";

const mocks = vi.hoisted(() => ({ approveRuleDraft: vi.fn() }));

vi.mock("@/server/venues/approve-rule-draft", () => ({ approveRuleDraft: mocks.approveRuleDraft }));

const ROLES: BuilderRole[] = [
  { id: "sr-server", name: "Server", points: 1, isSupervisor: false },
  { id: "sr-busser", name: "Busser", points: 0.5, isSupervisor: false },
  { id: "sr-lead", name: "Shift lead", points: 1, isSupervisor: true },
];
const CURRENT: RuleDraft = {
  type: "HOURS_X_POINTS",
  points: { "sr-server": 1, "sr-busser": 0.5, "sr-lead": 1 },
  setAside: null,
};

beforeEach(() => {
  mocks.approveRuleDraft.mockReset();
  mocks.approveRuleDraft.mockResolvedValue({ status: "saved" });
});

function renderBuilder(roles = ROLES): void {
  render(<RuleBuilder venueId="venue-a" roles={roles} current={CURRENT} version="v-1" />);
}

function previewCell(name: string): string {
  const table = screen.getByRole("table", { name: "Sample shift preview" });
  return within(table).getByRole("row", { name: new RegExp(name) }).textContent ?? "";
}

describe("RuleBuilder templates (#32 AC1)", () => {
  it("offers the templates and explains one that does not fit the venue's roles", () => {
    renderBuilder([ROLES[0]]);

    for (const label of ["Split by hours", "Hours × role points", "Role points only"]) {
      expect(screen.getByRole("button", { name: label })).toBeEnabled();
    }
    expect(screen.getByRole("button", { name: "Servers 1.0 / Bussers 0.5" })).toBeDisabled();
    expect(screen.getByText("Needs job roles named Server and Busser.")).toBeInTheDocument();
  });

  it("applies a template to the draft and the preview", () => {
    renderBuilder();
    expect(previewCell("Server 1")).toContain("$160.00"); // hours × points: 6 of 15

    fireEvent.click(screen.getByRole("button", { name: "Split by hours" }));

    expect(screen.getByRole("button", { name: "Split by hours" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText("Rule: Hours only")).toBeInTheDocument();
    expect(previewCell("Server 1")).toContain("$120.00"); // hours only: 6 of 20
  });
});

describe("RuleBuilder sentences and live preview (#32 AC2, AC3)", () => {
  it("a ratio sentence updates the points and the preview as it changes", () => {
    renderBuilder();
    fireEvent.click(screen.getByRole("button", { name: "Add a ratio sentence" }));

    expect(screen.getByText("Server gets 2× what Busser gets")).toBeInTheDocument();
    expect(screen.getByText("Points: Server 1, Busser 0.5")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Sentence 1 times"), { target: { value: "4" } });

    expect(screen.getByText("Server gets 4× what Busser gets")).toBeInTheDocument();
    expect(screen.getByText("Points: Server 2, Busser 0.5")).toBeInTheDocument();
    expect(previewCell("Server 1")).toContain("$192.00"); // 12 of 25
  });

  it("a set-aside sentence shows its share of the sample tips", () => {
    renderBuilder();
    fireEvent.click(screen.getByRole("button", { name: "Add a set-aside sentence" }));
    fireEvent.change(screen.getByLabelText("Sentence 1 role"), { target: { value: "sr-busser" } });
    fireEvent.change(screen.getByLabelText("Sentence 1 percent"), { target: { value: "20" } });

    expect(screen.getByText("Busser keeps 20% of the tips")).toBeInTheDocument();
    expect(screen.getByText("Set-aside: Busser keeps 20%")).toBeInTheDocument();
    expect(screen.getByText("Busser keeps 20% of the sample tips ($80.00).")).toBeInTheDocument();
    expect(previewCell("Busser 1")).toContain("$48.00"); // 6 of 10 of $80.00
  });

  it("shows a sentence's error, leaves it out of the draft and blocks Approve", () => {
    renderBuilder();
    fireEvent.click(screen.getByRole("button", { name: "Add a ratio sentence" }));
    fireEvent.change(screen.getByLabelText("Sentence 1 times"), { target: { value: "50" } });

    expect(screen.getByText("Enter a number from 0.1 to 10.")).toBeInTheDocument();
    expect(screen.getByText("Points: Server 1, Busser 0.5")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Approve and save rule" })).toBeDisabled();
  });

  it("removes a sentence", () => {
    renderBuilder();
    fireEvent.click(screen.getByRole("button", { name: "Add a ratio sentence" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove sentence 1" }));

    expect(screen.queryByText(/gets 2× what/)).not.toBeInTheDocument();
  });
});

describe("RuleBuilder saves nothing until Approve (#32 AC4)", () => {
  it("never calls the server while building, then submits the draft on Approve", async () => {
    renderBuilder();
    fireEvent.click(screen.getByRole("button", { name: "Split by hours" }));
    fireEvent.click(screen.getByRole("button", { name: "Add a set-aside sentence" }));
    fireEvent.change(screen.getByLabelText("Sentence 1 role"), { target: { value: "sr-busser" } });
    fireEvent.change(screen.getByLabelText("Sentence 1 percent"), { target: { value: "10" } });
    expect(mocks.approveRuleDraft).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Approve and save rule" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Rule saved. Shifts previewed from now on use it.",
    );
    expect(mocks.approveRuleDraft).toHaveBeenCalledTimes(1);
    const [venueId, , formData] = mocks.approveRuleDraft.mock.calls[0] as [
      string,
      unknown,
      FormData,
    ];
    expect(venueId).toBe("venue-a");
    expect(Object.fromEntries(formData.entries())).toEqual({
      type: "HOURS",
      "points.sr-server": "1",
      "points.sr-busser": "0.5",
      "points.sr-lead": "1",
      setAsideRoleId: "sr-busser",
      setAsidePercent: "10",
      version: "v-1",
    });
  });

  it("shows the server's refusal", async () => {
    mocks.approveRuleDraft.mockResolvedValue({
      status: "invalid",
      fieldErrors: {},
      formError: "You can't change this venue's settings",
    });
    renderBuilder();

    fireEvent.click(screen.getByRole("button", { name: "Approve and save rule" }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("You can't change this venue's settings"),
    );
  });
});
