// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guard tests for `.github/dependabot.yml` (#81), read as text like `src/ci-workflow.test.ts`.
 */
const PATH = join(process.cwd(), ".github/dependabot.yml");
const TEXT = existsSync(PATH) ? readFileSync(PATH, "utf8") : "";

/** The text of one `updates:` entry, from `  - package-ecosystem: <name>` to the next entry. */
function update(ecosystem: string): string {
  const entries = TEXT.split(/\n(?= {2}- package-ecosystem: )/);
  return entries.find((e) => e.startsWith(`  - package-ecosystem: ${ecosystem}\n`)) ?? "";
}

describe("dependabot.yml (#81 AC7)", () => {
  it("is version 2", () => {
    expect(TEXT).toMatch(/^version: 2$/m);
  });

  it.each(["npm", "github-actions"])("updates %s monthly, grouped, with few open PRs", (eco) => {
    const entry = update(eco);
    expect(entry).toMatch(/\n {6}interval: monthly\n/);
    expect(entry).toMatch(/\n {4}open-pull-requests-limit: [1-5]\n/);
    expect(entry).toMatch(/\n {4}groups:\n/);
  });

  it("groups npm minor and patch updates", () => {
    expect(update("npm")).toMatch(/update-types: \[minor, patch\]/);
  });

  it("checks the workflows and the local setup action", () => {
    const entry = update("github-actions");
    expect(entry).toMatch(/\n {6}- "\/"\n/);
    expect(entry).toMatch(/\n {6}- "\/\.github\/actions\/setup"\n/);
  });

  it.each(["npm", "github-actions"])(
    "waits at least 7 days before proposing a new %s release (security review Low 2)",
    (eco) => {
      const days = update(eco).match(/\n {4}cooldown:\n {6}default-days: (\d+)\n/)?.[1];
      expect(Number(days ?? 0)).toBeGreaterThanOrEqual(7);
    },
  );

  it("leaves next-auth on its pinned beta (CLAUDE.md)", () => {
    expect(update("npm")).toMatch(/\n {6}- dependency-name: next-auth\n/);
  });
});
