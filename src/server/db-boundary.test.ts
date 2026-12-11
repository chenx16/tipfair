// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const SRC = join(process.cwd(), "src");
const SERVER = join(SRC, "server");

/** Import specifiers that mean "talks to the database". */
const DB_IMPORT = /from\s+["'](@prisma\/[^"']+|[^"']*generated\/prisma[^"']*|@\/server\/db)["']/g;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}

describe("database access boundary (AC6)", () => {
  it("no file outside src/server imports Prisma, the generated client or the db module", () => {
    const outsideServer = sourceFiles(SRC).filter((file) => !file.startsWith(SERVER));
    expect(outsideServer.length).toBeGreaterThan(0);

    const violations = outsideServer.flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(DB_IMPORT)].map(
        (match) => `${relative(process.cwd(), file)} imports ${match[1]}`,
      ),
    );
    expect(violations).toEqual([]);
  });
});
