import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemberRoleForm } from "./MemberRoleForm";

vi.mock("@/server/venues/change-member-role", () => ({ changeMemberRole: vi.fn() }));

const STAFF_ROLES = [
  { id: "sr-server", name: "Server" },
  { id: "sr-busser", name: "Busser" },
];

function renderForm(role: "MANAGER" | "STAFF"): void {
  render(
    <MemberRoleForm
      venueId="venue-a"
      membershipId="m-sam"
      memberLabel="Sam"
      role={role}
      staffRoleId={role === "STAFF" ? "sr-server" : null}
      staffRoles={STAFF_ROLES}
    />,
  );
}

describe("MemberRoleForm keeps managers out of the tip pool (#27)", () => {
  it("offers a job role for STAFF", () => {
    renderForm("STAFF");

    expect(screen.getByLabelText("Job role for Sam")).toHaveValue("sr-server");
  });

  it("hides the job role while MANAGER is chosen", () => {
    renderForm("STAFF");

    fireEvent.change(screen.getByLabelText("Role for Sam"), { target: { value: "MANAGER" } });

    expect(screen.queryByLabelText("Job role for Sam")).not.toBeInTheDocument();
  });

  it("shows no job role for a MANAGER", () => {
    renderForm("MANAGER");

    expect(screen.queryByLabelText("Job role for Sam")).not.toBeInTheDocument();
  });
});
