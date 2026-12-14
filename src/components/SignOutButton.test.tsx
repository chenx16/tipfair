import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { signOutOfTipFair } from "@/server/auth/actions";
import { SignOutButton } from "./SignOutButton";

vi.mock("@/server/auth/actions", () => ({
  signInWithGoogle: vi.fn(async () => {}),
  signOutOfTipFair: vi.fn(async () => {}),
}));

describe("SignOutButton (#18 AC1)", () => {
  it("submits to the sign-out server action", async () => {
    render(<SignOutButton />);

    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));

    await waitFor(() => expect(signOutOfTipFair).toHaveBeenCalledTimes(1));
  });

  it("keeps its page look by default", () => {
    render(<SignOutButton />);

    expect(screen.getByRole("button", { name: "Sign out" })).not.toHaveClass("header-link");
  });

  it("uses the header pill style in the site header (#105)", () => {
    render(<SignOutButton variant="header" />);

    expect(screen.getByRole("button", { name: "Sign out" })).toHaveClass("header-link");
  });
});
