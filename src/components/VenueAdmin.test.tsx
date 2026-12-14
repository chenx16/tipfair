import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ConfirmActionButton, DeleteVenueForm, RenameVenueForm } from "./VenueAdmin";

describe("venue admin forms", () => {
  it("renames: shows the current name and submits the new one", async () => {
    const action = vi.fn(async () => ({ status: "saved" as const }));
    render(<RenameVenueForm action={action} venueName="Corner Café" />);

    const input = screen.getByLabelText("Venue name");
    expect(input).toHaveValue("Corner Café");
    fireEvent.change(input, { target: { value: "Corner Bistro" } });
    fireEvent.click(screen.getByRole("button", { name: "Rename" }));

    await waitFor(() => expect(action).toHaveBeenCalled());
    const formData = (action.mock.calls[0] as unknown[])[1] as FormData;
    expect(formData.get("name")).toBe("Corner Bistro");
    expect(await screen.findByRole("status")).toHaveTextContent("Venue renamed.");
  });

  it("delete: shows the server's message when the typed name does not match", async () => {
    const action = vi.fn(async () => ({
      status: "invalid" as const,
      fieldErrors: { confirmName: "Type the venue name exactly to delete it" },
    }));
    render(<DeleteVenueForm action={action} venueName="Corner Café" />);

    fireEvent.change(screen.getByLabelText("Type the venue name to confirm"), {
      target: { value: "nope" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Delete venue" }));

    expect(await screen.findByText("Type the venue name exactly to delete it")).toBeInTheDocument();
  });

  it("confirm button: does nothing when the user cancels the browser prompt", () => {
    const action = vi.fn(async () => ({ status: "saved" as const }));
    vi.spyOn(window, "confirm").mockReturnValue(false);
    render(
      <ConfirmActionButton
        action={action}
        label="Remove"
        accessibleName="Remove Sam Server"
        confirmMessage="Remove Sam Server?"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Remove Sam Server" }));
    expect(window.confirm).toHaveBeenCalledWith("Remove Sam Server?");
    expect(action).not.toHaveBeenCalled();
  });

  it("confirm button: runs the action when confirmed and shows its error", async () => {
    const action = vi.fn(async () => ({
      status: "invalid" as const,
      fieldErrors: {},
      formError: "Member not found.",
    }));
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(
      <ConfirmActionButton
        action={action}
        label="Remove"
        accessibleName="Remove Sam Server"
        confirmMessage="Remove Sam Server?"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Remove Sam Server" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Member not found.");
  });
});
