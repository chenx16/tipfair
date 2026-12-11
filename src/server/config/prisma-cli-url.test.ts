// @vitest-environment node
import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { resolveDirectUrl } from "./prisma-cli-url";

const URL = "postgresql://user:pass@localhost:5432/test";

describe("resolveDirectUrl (prisma.config.ts datasource url)", () => {
  it("returns DIRECT_URL when it is set", () => {
    expect(resolveDirectUrl({ DIRECT_URL: URL }, ["migrate", "deploy"])).toBe(URL);
  });

  it.each([[["generate"]], [["validate"]], [["format"]], [[]]])(
    "returns undefined without DIRECT_URL for %j (no database needed)",
    (args) => {
      expect(resolveDirectUrl({}, args)).toBeUndefined();
    },
  );

  it.each([[["migrate", "deploy"]], [["migrate", "dev"]], [["db", "push"]], [["studio"]]])(
    "throws a clear error without DIRECT_URL for %j",
    (args) => {
      expect(() => resolveDirectUrl({}, args)).toThrow(/DIRECT_URL is not set/);
    },
  );

  it("treats an empty DIRECT_URL as missing", () => {
    expect(() => resolveDirectUrl({ DIRECT_URL: "" }, ["migrate", "deploy"])).toThrow(
      /DIRECT_URL is not set/,
    );
  });

  it("skips global flags before the command", () => {
    expect(() => resolveDirectUrl({}, ["--config", "prisma.config.ts", "migrate", "status"])).toThrow(
      /DIRECT_URL is not set/,
    );
    expect(resolveDirectUrl({}, ["--config", "prisma.config.ts", "generate"])).toBeUndefined();
  });
});

/** Runs the real Prisma CLI with no database env and no .env file. */
function prismaWithoutDbEnv(args: string[]): { status: number | null; output: string } {
  const env: NodeJS.ProcessEnv = { ...process.env, DOTENV_CONFIG_PATH: "/nonexistent/.env" };
  delete env.DATABASE_URL;
  delete env.DIRECT_URL;
  const result = spawnSync("npx", ["prisma", ...args], { env, encoding: "utf8", timeout: 60_000 });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

describe("prisma CLI with no DATABASE_URL / DIRECT_URL (npm install, CI, Vercel)", () => {
  it("loads the config and validates the schema", () => {
    const { status, output } = prismaWithoutDbEnv(["validate"]);
    expect({ status, output }).toMatchObject({ status: 0 });
  }, 60_000);

  it("fails migrate with a clear DIRECT_URL error", () => {
    const { status, output } = prismaWithoutDbEnv(["migrate", "status"]);
    expect(status).not.toBe(0);
    expect(output).toMatch(/DIRECT_URL is not set/);
  }, 60_000);
});
