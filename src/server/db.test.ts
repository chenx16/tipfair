// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createPrismaClient } from "./db";

const CONNECTION_STRING = /postgres(ql)?:\/\//i;

function read(path: string): string {
  return readFileSync(join(process.cwd(), path), "utf8");
}

describe("database connection config (AC5)", () => {
  it("throws a clear error when DATABASE_URL is not set", () => {
    expect(() => createPrismaClient({})).toThrow("DATABASE_URL is not set");
  });

  it("creates a client from DATABASE_URL without connecting", async () => {
    const client = createPrismaClient({
      DATABASE_URL: "postgresql://user:pass@localhost:5432/test",
    });
    expect(typeof client.venue.findMany).toBe("function");
    await client.$disconnect();
  });

  it("reads DATABASE_URL in db.ts and DIRECT_URL in prisma.config.ts", () => {
    expect(read("src/server/db.ts")).toMatch(/env\.DATABASE_URL/);
    expect(read("prisma.config.ts")).toMatch(/resolveDirectUrl\(process\.env/);
    expect(read("src/server/config/prisma-cli-url.ts")).toMatch(/env\.DIRECT_URL/);
  });

  it("has no connection string literal in schema, config, client or .env.example", () => {
    for (const path of [
      "prisma/schema.prisma",
      "prisma.config.ts",
      "src/server/db.ts",
      ".env.example",
    ]) {
      expect({ path, hasUrl: CONNECTION_STRING.test(read(path)) }).toEqual({ path, hasUrl: false });
    }
    expect(read("prisma/schema.prisma")).not.toMatch(/^\s*url\s*=/m);
  });

  it(".gitignore keeps .env files out of git", () => {
    expect(read(".gitignore").split("\n")).toContain(".env*");
  });
});
