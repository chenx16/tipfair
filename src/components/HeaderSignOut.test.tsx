import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { getSignedInUser } from "@/server/auth/current-user";
import { HeaderSignOut } from "./HeaderSignOut";

vi.mock("@/server/auth/current-user", () => ({ getSignedInUser: vi.fn() }));
vi.mock("@/server/auth/actions", () => ({ signOutOfTipFair: vi.fn(async () => {}) }));

beforeEach(() => {
  vi.mocked(getSignedInUser).mockReset();
});

describe("HeaderSignOut (#105 AC1–2)", () => {
  it("renders nothing for a signed-out visitor", async () => {
    vi.mocked(getSignedInUser).mockResolvedValue(null);

    const { container } = render(<>{await HeaderSignOut()}</>);

    expect(container).toBeEmptyDOMElement();
  });

  it("renders a Sign out button for a signed-in user", async () => {
    vi.mocked(getSignedInUser).mockResolvedValue({ id: "u-1", name: "Ana", email: null });

    render(<>{await HeaderSignOut()}</>);

    expect(screen.getByRole("button", { name: "Sign out" })).toHaveClass("header-link");
  });

  it("renders nothing (and logs) when the session lookup fails, so public pages still load", async () => {
    vi.mocked(getSignedInUser).mockRejectedValue(new Error("database down"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    const { container } = render(<>{await HeaderSignOut()}</>);

    expect(container).toBeEmptyDOMElement();
    expect(log).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });
});
