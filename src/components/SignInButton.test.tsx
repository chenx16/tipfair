import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { signInWithGoogle } from "@/server/auth/actions";
import { SignInButton } from "./SignInButton";

vi.mock("@/server/auth/actions", () => ({
  signInWithGoogle: vi.fn(async () => {}),
  signOutOfTipFair: vi.fn(async () => {}),
}));

describe("SignInButton (#18 AC1)", () => {
  it("submits to the Google sign-in server action", async () => {
    render(<SignInButton />);

    fireEvent.click(screen.getByRole("button", { name: "Sign in with Google" }));

    await waitFor(() => expect(signInWithGoogle).toHaveBeenCalledTimes(1));
  });
});
