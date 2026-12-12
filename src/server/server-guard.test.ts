// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const SRC = join(ROOT, "src");

/** Calling one of these first is how a server entry point checks who is calling. */
const GUARD_CALL = /\b(requireRole|requireUser)\(/;

/**
 * Entry points allowed without a guard, each with the reason. Keep this list short:
 * a new server action, route handler or data function should call requireRole/requireUser.
 */
const ALLOWED_WITHOUT_GUARD: Record<string, string> = {
  "src/server/auth/actions.ts": "sign-in and sign-out themselves",
  "src/app/api/auth/[...nextauth]/route.ts": "the Auth.js endpoints themselves",
  "src/server/auth/auth.ts": "Auth.js instance; the Prisma adapter manages users and sessions",
  "src/server/auth/require-role.ts": "the guard itself",
};

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "generated" ? [] : sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

/** Server actions, route handlers and modules that query the database. */
function isServerEntryPoint(path: string, code: string): boolean {
  return (
    /^["']use server["']/m.test(code) || /\/route\.ts$/.test(path) || /\bgetPrisma\(\)/.test(code)
  );
}

describe("server-side role checks (#18 AC5)", () => {
  const entryPoints = sourceFiles(SRC)
    .map((path) => ({ file: relative(ROOT, path), code: readFileSync(path, "utf8") }))
    .filter(({ file, code }) => isServerEntryPoint(file, code))
    .filter(({ file }) => file !== "src/server/prisma.ts");

  it("finds the server entry points", () => {
    expect(entryPoints.map((e) => e.file)).toEqual(
      expect.arrayContaining(["src/server/venues/my-venues.ts", "src/server/auth/actions.ts"]),
    );
  });

  it("every server action, route handler and DB query module calls requireRole or requireUser", () => {
    const unguarded = entryPoints
      .filter(({ file }) => !(file in ALLOWED_WITHOUT_GUARD))
      .filter(({ code }) => !GUARD_CALL.test(code))
      .map(({ file }) => file);
    expect(unguarded).toEqual([]);
  });

  it("the allow-list has no stale entries", () => {
    const files = new Set(entryPoints.map((e) => e.file));
    expect(Object.keys(ALLOWED_WITHOUT_GUARD).filter((file) => !files.has(file))).toEqual([]);
  });
});

/** Exported helpers whose first parameter is a Prisma transaction client: they do no role check. */
const TX_HELPER = /export async function (\w+)\(\s*\w+: Prisma\.TransactionClient\b/g;

function importsName(code: string, name: string): boolean {
  return new RegExp(`import\\s*(type\\s*)?\\{[^}]*\\b${name}\\b[^}]*\\}\\s*from`).test(code);
}

describe("transaction-client helpers are only used behind a guard (#62 security review Low 1)", () => {
  const files = sourceFiles(SRC).map((path) => ({
    file: relative(ROOT, path),
    code: readFileSync(path, "utf8"),
  }));
  const helpers = files.flatMap(({ file, code }) =>
    [...code.matchAll(TX_HELPER)].map((match) => ({ name: match[1], file })),
  );

  it("finds the helpers that take a transaction client", () => {
    expect(helpers.map((h) => h.name)).toEqual(
      expect.arrayContaining(["readShiftRoster", "readPoolingRuleType", "lockVenueRow"]),
    );
  });

  it("every file that imports one also calls requireRole or requireUser", () => {
    const unguarded = files.flatMap(({ file, code }) =>
      helpers
        .filter((helper) => helper.file !== file && importsName(code, helper.name))
        .filter(() => !GUARD_CALL.test(code))
        .map((helper) => `${file} imports ${helper.name}`),
    );
    expect(unguarded).toEqual([]);
  });
});
