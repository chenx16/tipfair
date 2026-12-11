import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import PrivacyPage from "./page";

describe("privacy page", () => {
  it("explains what TipFair stores, where, and who to contact", () => {
    render(<PrivacyPage />);

    expect(screen.getByRole("heading", { level: 1, name: "Privacy Policy" })).toBeInTheDocument();
    expect(screen.getByText(/name and email address/i)).toBeInTheDocument();
    expect(screen.getByText(/Neon/)).toBeInTheDocument();
    expect(screen.getByText(/never moves real money/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "chendoris0804@gmail.com" })).toHaveAttribute(
      "href",
      "mailto:chendoris0804@gmail.com",
    );
    expect(screen.getByRole("link", { name: /back to tipfair/i })).toHaveAttribute("href", "/");
  });
});
