// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guard tests for the coverage gate (#33). They read config files as text, like
 * `src/ci-workflow.test.ts`, so a later edit cannot quietly drop the threshold.
 */
const VITEST_CONFIG = readFileSync(join(process.cwd(), "vitest.config.ts"), "utf8");
const CI = readFileSync(join(process.cwd(), ".github/workflows/ci.yml"), "utf8");

describe("coverage threshold (#33 AC2)", () => {
  it("vitest.config.ts enforces at least 70% line coverage", () => {
    const match = /thresholds:\s*\{[^}]*\blines:\s*(\d+)/.exec(VITEST_CONFIG);
    expect(match, "coverage.thresholds.lines is missing").not.toBeNull();
    expect(Number(match![1])).toBeGreaterThanOrEqual(70);
  });

  it("CI runs the coverage script, so a drop below the threshold fails the build", () => {
    expect(CI).toMatch(/- run: npm run test:coverage\n/);
  });
});

describe("Stryker mutation testing (#33 AC3)", () => {
  const read = (path: string): string => readFileSync(join(process.cwd(), path), "utf8");

  it("mutates only the split engine, with the Vitest runner", () => {
    const config = JSON.parse(read("stryker.config.json")) as {
      testRunner?: string;
      mutate?: string[];
    };
    expect(config.testRunner).toBe("vitest");
    expect(config.mutate).toEqual(["src/lib/split/**/*.ts", "!src/lib/split/**/*.test.ts"]);
  });

  it("has an npm script, and its reports and temp files are not committed", () => {
    const pkg = JSON.parse(read("package.json")) as { scripts: Record<string, string> };
    expect(pkg.scripts["test:mutation"]).toBe("stryker run");
    expect(read(".gitignore")).toMatch(/^\/reports\/?$/m);
    expect(read(".gitignore")).toMatch(/^\/?\.stryker-tmp\/?$/m);
  });
});
