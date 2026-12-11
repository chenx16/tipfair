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
  "src/server/preview-shift-split.ts":
    "stateless preview, persists nothing and has no venue yet; gets requireRole in S1-8 (#24)",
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
