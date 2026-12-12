import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { TIP_POOL_EXCLUSION_MESSAGE } from "@/lib/split/tip-pool-rule";
import { InviteForm } from "./InviteForm";

const mocks = vi.hoisted(() => ({ createInvite: vi.fn() }));
vi.mock("@/server/invites/create-invite", () => ({ createInvite: mocks.createInvite }));

const STAFF_ROLES = [
  { id: "sr-server", name: "Server" },
  { id: "sr-busser", name: "Busser" },
];

beforeEach(() => {
  mocks.createInvite.mockReset();
});

function submit(): void {
  fireEvent.click(screen.getByRole("button", { name: "Create invite link" }));
}

describe("InviteForm (#23 AC2)", () => {
  it("lets the owner pick MANAGER or STAFF and a job role", () => {
    render(<InviteForm venueId="venue-a" staffRoles={STAFF_ROLES} />);

    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    const role = screen.getByLabelText("Role");
    expect([...role.querySelectorAll("option")].map((o) => o.textContent)).toEqual([
      "STAFF",
      "MANAGER",
    ]);
    const job = screen.getByLabelText("Job role (staff only)");
    expect([...job.querySelectorAll("option")].map((o) => o.textContent)).toEqual([
      "Server",
      "Busser",
    ]);
  });

  it("calls createInvite for this venue and shows the invite link once created", async () => {
    mocks.createInvite.mockResolvedValue({
      status: "created",
      email: "sam@example.com",
      role: "STAFF",
      link: "/invites/abc",
    });
    render(<InviteForm venueId="venue-a" staffRoles={STAFF_ROLES} />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "sam@example.com" } });

    submit();

    const link = await screen.findByRole("textbox", { name: "Invite link" });
    expect(link).toHaveValue(`${window.location.origin}/invites/abc`);
    expect(screen.getByText(/Send this link to sam@example.com/)).toBeInTheDocument();
    expect(mocks.createInvite.mock.calls[0][0]).toBe("venue-a");
  });

  it("shows field errors next to the inputs", async () => {
    mocks.createInvite.mockResolvedValue({
      status: "invalid",
      values: { email: "nope", role: "STAFF", staffRoleId: "sr-server" },
      fieldErrors: { email: "Enter a valid email address" },
    });
    render(<InviteForm venueId="venue-a" staffRoles={STAFF_ROLES} />);

    submit();

    expect(await screen.findByText("Enter a valid email address")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
  });
});

describe("InviteForm keeps managers out of the tip pool (#27)", () => {
  it("hides the job role while MANAGER is chosen and says why", () => {
    render(<InviteForm venueId="venue-a" staffRoles={STAFF_ROLES} />);

    fireEvent.change(screen.getByLabelText("Role"), { target: { value: "MANAGER" } });
    expect(screen.queryByLabelText("Job role (staff only)")).not.toBeInTheDocument();
    expect(screen.getByText(/Managers get no job role and no share of the tip pool/)).toBeVisible();

    fireEvent.change(screen.getByLabelText("Role"), { target: { value: "STAFF" } });
    expect(screen.getByLabelText("Job role (staff only)")).toBeInTheDocument();
  });

  it("shows the server's tip-pool message", async () => {
    mocks.createInvite.mockResolvedValue({
      status: "invalid",
      values: { email: "m@example.com", role: "MANAGER", staffRoleId: "sr-server" },
      fieldErrors: { staffRoleId: TIP_POOL_EXCLUSION_MESSAGE },
    });
    render(<InviteForm venueId="venue-a" staffRoles={STAFF_ROLES} />);

    submit();

    expect(await screen.findByText(TIP_POOL_EXCLUSION_MESSAGE)).toBeInTheDocument();
  });
});
