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
