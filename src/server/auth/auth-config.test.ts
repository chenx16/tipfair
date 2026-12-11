// @vitest-environment node
import { afterAll, describe, expect, it } from "vitest";
import type { Provider } from "next-auth/providers";
import type { Session, User } from "next-auth";
import type { AdapterUser } from "next-auth/adapters";
import { createPrismaClient } from "../db";
import { buildAuthConfig } from "./auth-config";

const prisma = createPrismaClient({ DATABASE_URL: "postgresql://user:pass@localhost:5432/test" });
const config = buildAuthConfig(prisma);

afterAll(() => prisma.$disconnect());

function providerId(provider: Provider): string {
  return typeof provider === "function" ? provider().id : provider.id;
}

describe("Auth.js config (#18 AC1)", () => {
  it("uses Google, the Prisma adapter and database sessions", () => {
    expect(config.providers.map(providerId)).toEqual(["google"]);
    expect(typeof config.adapter?.createUser).toBe("function");
    expect(typeof config.adapter?.getSessionAndUser).toBe("function");
    expect(config.session?.strategy).toBe("database");
  });

  it("sends sign-in to the landing page at /", () => {
    expect(config.pages?.signIn).toBe("/");
  });

  it("puts the user id on the session so server code can look up memberships", async () => {
    const session = { user: { name: "Ana" }, expires: "2027-01-01T00:00:00.000Z" } as Session;
    const user = { id: "user-1", email: "ana@example.com" } as AdapterUser & User;
    const result = await config.callbacks?.session?.({
      session,
      user,
    } as Parameters<NonNullable<NonNullable<typeof config.callbacks>["session"]>>[0]);
    expect(result?.user?.id).toBe("user-1");
  });
});

type SignInParams = Parameters<NonNullable<NonNullable<typeof config.callbacks>["signIn"]>>[0];

async function signIn(
  provider: string,
  profile: Record<string, unknown> | undefined,
): Promise<boolean | string | undefined> {
  return config.callbacks?.signIn?.({
    user: { id: "user-1", email: "ana@example.com" },
    account: { provider, type: "oidc", providerAccountId: "123" },
    profile,
  } as SignInParams);
}

describe("signIn callback rejects unverified Google emails (#49)", () => {
  it("allows a Google profile with a verified email", async () => {
    await expect(
      signIn("google", { email: "ana@example.com", email_verified: true }),
    ).resolves.toBe(true);
  });

  it("rejects a Google profile with email_verified false", async () => {
    await expect(
      signIn("google", { email: "ana@example.com", email_verified: false }),
    ).resolves.toBe(false);
  });

  it("rejects a Google profile with no email_verified flag", async () => {
    await expect(signIn("google", { email: "ana@example.com" })).resolves.toBe(false);
    await expect(signIn("google", undefined)).resolves.toBe(false);
  });

  it("rejects an email_verified flag that is not the boolean true", async () => {
    await expect(
      signIn("google", { email: "ana@example.com", email_verified: "true" }),
    ).resolves.toBe(false);
  });
});

describe("signIn callback fails closed for other providers (#49)", () => {
  it("rejects any provider other than Google, even with a verified email", async () => {
    await expect(
      signIn("github", { email: "ana@example.com", email_verified: true }),
    ).resolves.toBe(false);
  });
});
