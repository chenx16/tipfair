import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { SharesPager } from "./SharesPager";

const NO_VALUES = { from: "", to: "", venue: "", min: "", max: "" };

describe("SharesPager (#74 AC3)", () => {
  it("shows nothing when every share fits on page 1", () => {
    const { container } = render(<SharesPager page={1} total={50} values={NO_VALUES} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("on page 1 of several, says how many are shown and links to older shares", () => {
    render(<SharesPager page={1} total={73} values={NO_VALUES} />);

    expect(screen.getByText("Showing 1–50 of 73 shares.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Older shares →" })).toHaveAttribute(
      "href",
      "/dashboard?page=2",
    );
    expect(screen.queryByRole("link", { name: "← Newer shares" })).not.toBeInTheDocument();
  });

  it("on a middle page, links both ways", () => {
    render(<SharesPager page={2} total={173} values={NO_VALUES} />);

    expect(screen.getByText("Showing 51–100 of 173 shares.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "← Newer shares" })).toHaveAttribute(
      "href",
      "/dashboard",
    );
    expect(screen.getByRole("link", { name: "Older shares →" })).toHaveAttribute(
      "href",
      "/dashboard?page=3",
    );
  });

  it("on the last page, links only to newer shares", () => {
    render(<SharesPager page={2} total={73} values={NO_VALUES} />);

    expect(screen.getByText("Showing 51–73 of 73 shares.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Older shares →" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "← Newer shares" })).toBeInTheDocument();
  });

  it("keeps the current filters in the links", () => {
    render(
      <SharesPager
        page={2}
        total={173}
        values={{ from: "2026-12-01", to: "", venue: "v-cafe", min: "12.5", max: "" }}
      />,
    );

    expect(screen.getByRole("link", { name: "Older shares →" })).toHaveAttribute(
      "href",
      "/dashboard?from=2026-12-01&venue=v-cafe&min=12.5&page=3",
    );
    expect(screen.getByRole("link", { name: "← Newer shares" })).toHaveAttribute(
      "href",
      "/dashboard?from=2026-12-01&venue=v-cafe&min=12.5",
    );
  });

  it("encodes filter values in the links", () => {
    render(<SharesPager page={1} total={60} values={{ ...NO_VALUES, venue: "a&b=c" }} />);

    expect(screen.getByRole("link", { name: "Older shares →" })).toHaveAttribute(
      "href",
      "/dashboard?venue=a%26b%3Dc&page=2",
    );
  });

  it("says when the page is past the end, with a link back to the newest shares", () => {
    render(<SharesPager page={9} total={73} values={{ ...NO_VALUES, min: "5" }} />);

    expect(screen.getByText("There are no shares on page 9.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to the newest shares" })).toHaveAttribute(
      "href",
      "/dashboard?min=5",
    );
  });

  it("shows the message for an invalid page param", () => {
    render(
      <SharesPager page={1} total={10} values={NO_VALUES} error="Pick a page from the list" />,
    );

    expect(screen.getByText("Pick a page from the list")).toBeInTheDocument();
  });
});
