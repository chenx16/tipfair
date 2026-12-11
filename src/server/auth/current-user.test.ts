// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { requireUser } from "./current-user";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  redirect: vi.fn((url: string): never => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  }),
}));

vi.mock("./auth", () => ({ auth: mocks.auth }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));

beforeEach(() => {
  mocks.auth.mockReset();
  mocks.redirect.mockClear();
});

describe("requireUser for protected pages (#18 AC4)", () => {
  it("redirects a signed-out user to the sign-in page", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(requireUser()).rejects.toThrow("NEXT_REDIRECT /");
    expect(mocks.redirect).toHaveBeenCalledWith("/");
  });

  it("redirects when the session has no user id", async () => {
    mocks.auth.mockResolvedValue({ user: { name: "Ana" }, expires: "2027-01-01" });

    await expect(requireUser()).rejects.toThrow("NEXT_REDIRECT /");
  });

  it("returns the signed-in user", async () => {
    mocks.auth.mockResolvedValue({
      user: { id: "u-1", name: "Ana", email: "ana@example.com", image: "x" },
      expires: "2027-01-01",
    });

    await expect(requireUser()).resolves.toEqual({
      id: "u-1",
      name: "Ana",
      email: "ana@example.com",
    });
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});
