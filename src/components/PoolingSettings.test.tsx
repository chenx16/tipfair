import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { VenueSettingsData } from "@/server/venues/venue-settings";
import { PoolingSettings } from "./PoolingSettings";

const mocks = vi.hoisted(() => ({
  savePoolingRule: vi.fn(),
  addStaffRole: vi.fn(),
  updateStaffRole: vi.fn(),
}));
vi.mock("@/server/venues/save-pooling-rule", () => ({ savePoolingRule: mocks.savePoolingRule }));
vi.mock("@/server/venues/add-staff-role", () => ({ addStaffRole: mocks.addStaffRole }));
vi.mock("@/server/venues/update-staff-role", () => ({ updateStaffRole: mocks.updateStaffRole }));

const DATA: VenueSettingsData = {
  venueId: "venue-a",
  venueName: "Corner Café",
  canEdit: true,
  ruleType: "HOURS_X_POINTS",
  staffRoles: [
    { id: "sr-server", name: "Server", points: "1", isSupervisor: false },
    { id: "sr-busser", name: "Busser", points: "0.5", isSupervisor: false },
  ],
  setAside: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.savePoolingRule.mockResolvedValue({ status: "saved" });
  mocks.addStaffRole.mockResolvedValue({ status: "saved" });
  mocks.updateStaffRole.mockResolvedValue({ status: "saved" });
});

describe("PoolingSettings for the OWNER (#26 AC1, AC2)", () => {
  it("offers the three rule types with the venue's rule selected", () => {
    render(<PoolingSettings data={DATA} />);

    const group = screen.getByRole("radiogroup", { name: "Pooling rule" });
    const radios = within(group).getAllByRole("radio");
    expect(radios.map((r) => (r as HTMLInputElement).value)).toEqual([
      "HOURS",
      "POINTS",
      "HOURS_X_POINTS",
    ]);
    expect(within(group).getByLabelText(/Hours × role points/)).toBeChecked();
    expect(within(group).getByLabelText(/Hours only/)).not.toBeChecked();
    expect(within(group).getByLabelText(/Role points only/)).not.toBeChecked();
  });

  it("saves the chosen rule for this venue", async () => {
    render(<PoolingSettings data={DATA} />);

    fireEvent.click(screen.getByLabelText(/Hours only/));
    fireEvent.click(screen.getByRole("button", { name: "Save rule" }));

    await waitFor(() => expect(mocks.savePoolingRule).toHaveBeenCalled());
    const [venueId, , formData] = mocks.savePoolingRule.mock.calls[0];
    expect(venueId).toBe("venue-a");
    expect((formData as FormData).get("type")).toBe("HOURS");
    expect(await screen.findByText("Rule saved")).toBeInTheDocument();
  });

  it("lets the owner edit each role's name and points", async () => {
    render(<PoolingSettings data={DATA} />);

    expect(screen.getByLabelText("Name of Server")).toHaveValue("Server");
    expect(screen.getByLabelText("Points for Busser")).toHaveValue("0.5");

    fireEvent.change(screen.getByLabelText("Points for Busser"), { target: { value: "0.75" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Busser" }));

    await waitFor(() => expect(mocks.updateStaffRole).toHaveBeenCalled());
    const [venueId, staffRoleId, , formData] = mocks.updateStaffRole.mock.calls[0];
    expect([venueId, staffRoleId]).toEqual(["venue-a", "sr-busser"]);
    expect((formData as FormData).get("points")).toBe("0.75");
  });

  it("adds a role", async () => {
    render(<PoolingSettings data={DATA} />);

    fireEvent.change(screen.getByLabelText("New role name"), { target: { value: "Bartender" } });
    fireEvent.change(screen.getByLabelText("New role points"), { target: { value: "0.8" } });
    fireEvent.click(screen.getByRole("button", { name: "Add role" }));

    await waitFor(() => expect(mocks.addStaffRole).toHaveBeenCalled());
    const [venueId, , formData] = mocks.addStaffRole.mock.calls[0];
    expect(venueId).toBe("venue-a");
    expect((formData as FormData).get("name")).toBe("Bartender");
    expect((formData as FormData).get("points")).toBe("0.8");
  });

  it("shows field errors from the server", async () => {
    mocks.addStaffRole.mockResolvedValue({
      status: "invalid",
      fieldErrors: { name: "This venue already has a role with that name" },
    });
    render(<PoolingSettings data={DATA} />);

    fireEvent.change(screen.getByLabelText("New role name"), { target: { value: "Server" } });
    fireEvent.change(screen.getByLabelText("New role points"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Add role" }));

    expect(
      await screen.findByText("This venue already has a role with that name"),
    ).toBeInTheDocument();
  });
});

describe("PoolingSettings for a MANAGER (read-only)", () => {
  const managerView = { ...DATA, canEdit: false, ruleType: "POINTS" as const };

  it("shows the rule and the roles without any controls", () => {
    render(<PoolingSettings data={managerView} />);

    expect(screen.getByText(/Role points only/)).toBeInTheDocument();
    const table = screen.getByRole("table", { name: "Staff roles" });
    expect(within(table).getByText("Server")).toBeInTheDocument();
    expect(within(table).getByText("0.5")).toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText(/Only the owner can change/)).toBeInTheDocument();
  });
});

describe("PoolingSettings supervisor roles (#27)", () => {
  it("lets the owner mark a role as supervisor", async () => {
    render(<PoolingSettings data={DATA} />);

    const box = screen.getByRole("checkbox", { name: "Busser is a supervisor (no tip share)" });
    expect(box).not.toBeChecked();
    fireEvent.click(box);
    fireEvent.click(screen.getByRole("button", { name: "Save Busser" }));

    await waitFor(() => expect(mocks.updateStaffRole).toHaveBeenCalled());
    const [, , , formData] = mocks.updateStaffRole.mock.calls[0];
    expect((formData as FormData).get("isSupervisor")).toBe("on");
  });

  it("can add a new role as a supervisor", () => {
    render(<PoolingSettings data={DATA} />);

    expect(
      screen.getByRole("checkbox", { name: "New role is a supervisor (no tip share)" }),
    ).not.toBeChecked();
  });

  it("shows managers which roles are supervisors", () => {
    const staffRoles = [
      DATA.staffRoles[0],
      { ...DATA.staffRoles[1], name: "Shift lead", isSupervisor: true },
    ];
    render(<PoolingSettings data={{ ...DATA, canEdit: false, staffRoles }} />);

    expect(screen.getByRole("row", { name: /Shift lead/ })).toHaveTextContent(/Supervisor/);
    expect(screen.getByRole("row", { name: /Server/ })).not.toHaveTextContent(/Supervisor/);
  });
});

describe("PoolingSettings set-aside (#32)", () => {
  it("shows the saved set-aside and links the owner to the rule builder", () => {
    render(
      <PoolingSettings
        data={{
          ...DATA,
          setAside: { staffRoleId: "sr-busser", staffRoleName: "Busser", percent: 10 },
        }}
      />,
    );

    expect(screen.getByText("Busser keeps 10% of each shift's tips.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the rule builder" })).toHaveAttribute(
      "href",
      "/venues/venue-a/settings/builder",
    );
  });

  it("says when there is no set-aside, and hides the builder link from a manager", () => {
    render(<PoolingSettings data={{ ...DATA, canEdit: false }} />);

    expect(
      screen.getByText("No set-aside: the whole pool is split by the rule."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Open the rule builder" })).not.toBeInTheDocument();
  });
});
