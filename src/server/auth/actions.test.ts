// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { signInToAcceptInvite } from "./actions";

const mocks = vi.hoisted(() => ({ signIn: vi.fn(), signOut: vi.fn() }));
vi.mock("./auth", () => ({ signIn: mocks.signIn, signOut: mocks.signOut }));

beforeEach(() => {
  mocks.signIn.mockReset();
});

describe("signInToAcceptInvite (#23 AC3)", () => {
  it("signs in with Google and comes back to the invite link", async () => {
    const token = "c".repeat(43);
    await signInToAcceptInvite(token);
    expect(mocks.signIn).toHaveBeenCalledWith("google", { redirectTo: `/invites/${token}` });
  });

  it("never redirects to anything but an invite path (no open redirect)", async () => {
    await signInToAcceptInvite("https://evil.example/x");
    expect(mocks.signIn).toHaveBeenCalledWith("google", { redirectTo: "/dashboard" });
  });
});
