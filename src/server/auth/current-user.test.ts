// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getSignedInUser, requireUser } from "./current-user";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  cookieNames: [] as string[],
  redirect: vi.fn((url: string): never => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  }),
}));

vi.mock("./auth", () => ({ auth: mocks.auth }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ has: (name: string) => mocks.cookieNames.includes(name) }),
}));

beforeEach(() => {
  mocks.auth.mockReset();
  mocks.redirect.mockClear();
  mocks.cookieNames = ["authjs.session-token"];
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

  it("redirects without calling Auth.js when there is no session cookie", async () => {
    mocks.cookieNames = [];

    await expect(requireUser()).rejects.toThrow("NEXT_REDIRECT /");
    expect(mocks.auth).not.toHaveBeenCalled();
  });

  it("reads the session when the secure (HTTPS) session cookie is set", async () => {
    mocks.cookieNames = ["__Secure-authjs.session-token"];
    mocks.auth.mockResolvedValue({ user: { id: "u-1" }, expires: "2027-01-01" });

    await expect(requireUser()).resolves.toMatchObject({ id: "u-1" });
  });
});

describe("getSignedInUser for the header (#105)", () => {
  it("returns null without calling Auth.js when there is no session cookie", async () => {
    mocks.cookieNames = [];

    await expect(getSignedInUser()).resolves.toBeNull();
    expect(mocks.auth).not.toHaveBeenCalled();
  });

  it("returns null when the session has no user id, without redirecting", async () => {
    mocks.auth.mockResolvedValue({ user: { name: "Ana" }, expires: "2027-01-01" });

    await expect(getSignedInUser()).resolves.toBeNull();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("returns the signed-in user", async () => {
    mocks.auth.mockResolvedValue({
      user: { id: "u-1", name: "Ana", email: "ana@example.com" },
      expires: "2027-01-01",
    });

    await expect(getSignedInUser()).resolves.toEqual({
      id: "u-1",
      name: "Ana",
      email: "ana@example.com",
    });
  });
});
