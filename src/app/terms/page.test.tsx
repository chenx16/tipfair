import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import TermsPage from "./page";

describe("terms page", () => {
  it("says TipFair is a demo that records splits but never moves money", () => {
    render(<TermsPage />);

    expect(screen.getByRole("heading", { level: 1, name: "Terms of Use" })).toBeInTheDocument();
    expect(screen.getAllByText(/demo/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/never moves real money/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
      "href",
      "/privacy",
    );
    expect(screen.getByRole("link", { name: "chendoris0804@gmail.com" })).toHaveAttribute(
      "href",
      "mailto:chendoris0804@gmail.com",
    );
    expect(screen.getByRole("link", { name: /back to tipfair/i })).toHaveAttribute("href", "/");
  });
});
