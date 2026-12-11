import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import Home from "./page";

vi.mock("@/server/auth/actions", () => ({
  signInWithGoogle: vi.fn(async () => {}),
  signOutOfTipFair: vi.fn(async () => {}),
}));

describe("landing page (#18 AC1)", () => {
  it("shows the TipFair landing page with a Sign in with Google button", () => {
    render(<Home />);

    expect(screen.getByRole("heading", { level: 1, name: "TipFair" })).toBeInTheDocument();
    expect(screen.getByText(/split pooled tips fairly/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in with Google" })).toBeInTheDocument();
    expect(screen.queryByText(/To get started, edit/)).not.toBeInTheDocument();
  });

  it("links to the privacy policy and terms in the footer", () => {
    render(<Home />);

    const footer = screen.getByRole("contentinfo");
    expect(within(footer).getByRole("link", { name: "Privacy" })).toHaveAttribute(
      "href",
      "/privacy",
    );
    expect(within(footer).getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
  });
});
