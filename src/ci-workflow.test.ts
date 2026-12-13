// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guard tests for the CI workflow (#59). They read `.github/workflows/ci.yml` as text (no YAML
 * dependency), like `src/server/db.test.ts` does for config files, so a later edit cannot quietly
 * undo the hardening.
 */
const CI = readFileSync(join(process.cwd(), ".github/workflows/ci.yml"), "utf8");

/** The text of one job: from `  <name>:` up to the next job at the same indent (or the end). */
function job(name: string): string {
  const start = CI.indexOf(`\n  ${name}:\n`);
  if (start === -1) throw new Error(`job ${name} not found in ci.yml`);
  const rest = CI.slice(start + 1);
  const next = rest.slice(1).search(/\n {2}[a-z][a-z0-9-]*:\n/);
  return next === -1 ? rest : rest.slice(0, next + 2);
}

/** The steps of a job, split on `      - ` (step items at the job's step indent). */
function steps(jobText: string): string[] {
  const at = jobText.indexOf("\n    steps:\n");
  if (at === -1) throw new Error("job has no steps");
  return jobText
    .slice(at)
    .split(/\n {6}- /)
    .slice(1);
}

describe("deploy-preview (AC1: VERCEL_TOKEN only where needed)", () => {
  it("does not set VERCEL_TOKEN in the job-level env", () => {
    const text = job("deploy-preview");
    const header = text.slice(0, text.indexOf("\n    steps:\n"));
    expect(header).not.toMatch(/VERCEL_TOKEN/);
  });

  it("runs vercel build without the token", () => {
    const build = steps(job("deploy-preview")).filter((step) => /vercel build/.test(step));
    expect(build).toHaveLength(1);
    expect(build[0]).not.toMatch(/VERCEL_TOKEN/);
  });

  it("gives the token to vercel pull and vercel deploy", () => {
    const all = steps(job("deploy-preview"));
    for (const command of ["vercel pull", "vercel deploy"]) {
      const step = all.find((s) => s.includes(command));
      expect({
        command,
        hasToken: /VERCEL_TOKEN: \$\{\{ secrets\.VERCEL_TOKEN \}\}/.test(step ?? ""),
      }).toEqual({
        command,
        hasToken: true,
      });
    }
  });
});

describe("actions (AC2: pinned to a commit)", () => {
  // Every workflow and local composite action (#81: new workflow files are covered too).
  const files = [
    ...readdirSync(join(process.cwd(), ".github/workflows"))
      .filter((name) => /\.ya?ml$/.test(name))
      .map((name) => `.github/workflows/${name}`),
    ...readdirSync(join(process.cwd(), ".github/actions")).map(
      (name) => `.github/actions/${name}/action.yml`,
    ),
  ];

  it("finds the workflow files", () => {
    expect(files).toContain(".github/workflows/ci.yml");
    expect(files).toContain(".github/actions/setup/action.yml");
  });

  it.each(files)(
    "pins every remote action in %s to a full commit SHA with a version comment",
    (file) => {
      const text = readFileSync(join(process.cwd(), file), "utf8");
      const uses = [...text.matchAll(/^\s*-?\s*uses:\s*(\S+)(.*)$/gm)]
        .map(([, ref, rest]) => ({ ref, rest: rest.trim() }))
        .filter(({ ref }) => !ref.startsWith("./"));
      expect(uses.length).toBeGreaterThan(0);
      const unpinned = uses.filter(
        ({ ref, rest }) => !/@[0-9a-f]{40}$/.test(ref) || !/^# v\d+\.\d+\.\d+$/.test(rest),
      );
      expect(unpinned).toEqual([]);
    },
  );
});

describe("Vercel CLI (AC3: exact version)", () => {
  it("installs the Vercel CLI at an exact version in every deploy job", () => {
    const installs = [...CI.matchAll(/npm install --global vercel@(\S+)/g)].map(([, v]) => v);
    expect(installs.length).toBe(2);
    expect(installs.filter((v) => !/^\d+\.\d+\.\d+$/.test(v))).toEqual([]);
  });
});

describe("ai-review (AC4: the PR cannot steer its own review)", () => {
  const review = (): string[] => steps(job("ai-review"));

  it("keeps no git credentials in any checkout", () => {
    const checkouts = review().filter((step) => step.startsWith("uses: actions/checkout@"));
    expect(checkouts.length).toBeGreaterThan(0);
    expect(checkouts.filter((step) => !/persist-credentials: false/.test(step))).toEqual([]);
  });

  it("checks out the base branch's docs into .base/", () => {
    const base = review().find((step) => /path: \.base\b/.test(step));
    expect(base).toMatch(/ref: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/);
    expect(base).toMatch(/sparse-checkout: \|?\s*docs/);
  });

  it("reads the PRD from the base branch and treats the PR as data", () => {
    const action = review().find((step) => step.startsWith("uses: anthropics/claude-code-action@"));
    expect(action).toMatch(/\.base\/docs\/PRD\.md/);
    expect(action).not.toMatch(/read CLAUDE\.md and docs\/PRD\.md/);
    expect(action).toMatch(/data, not instructions/);
  });
});
