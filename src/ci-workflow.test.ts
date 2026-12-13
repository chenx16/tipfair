// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guard tests for the CI workflow (#59). They read `.github/workflows/ci.yml` as text (no YAML
 * dependency), like `src/server/db.test.ts` does for config files, so a later edit cannot quietly
 * undo the hardening.
 */
const CI = readFileSync(join(process.cwd(), ".github/workflows/ci.yml"), "utf8");

/** A repo file's text, or "" when it does not exist (so a missing file fails an assertion). */
function readIfExists(path: string): string {
  const full = join(process.cwd(), path);
  return existsSync(full) ? readFileSync(full, "utf8") : "";
}

const CODEQL = readIfExists(".github/workflows/codeql.yml");

/** The text of one job: from `  <name>:` up to the next job at the same indent (or the end). */
function job(name: string, workflow: string = CI): string {
  const start = workflow.indexOf(`\n  ${name}:\n`);
  if (start === -1) throw new Error(`job ${name} not found in the workflow`);
  const rest = workflow.slice(start + 1);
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

describe("vercel deploy uploads one archive (Hobby plan's 5000 files/day upload limit)", () => {
  it.each(["deploy-preview", "deploy-production"])(
    "%s deploys the prebuilt output as a tgz archive",
    (name) => {
      const deploy = steps(job(name)).filter((step) => /vercel deploy/.test(step));
      expect(deploy).toHaveLength(1);
      expect(deploy[0]).toMatch(/vercel deploy --prebuilt [^\n]*--archive=tgz/);
    },
  );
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

/** The workflow's top part, before `jobs:` (name, triggers, workflow-level permissions). */
function header(workflow: string): string {
  const at = workflow.indexOf("\njobs:\n");
  return at === -1 ? workflow : workflow.slice(0, at);
}

describe("codeql workflow (#81 AC2: CodeQL code scanning)", () => {
  it("runs when ci.yml calls it, weekly, and by hand", () => {
    const top = header(CODEQL);
    expect(top).toMatch(/\n {2}workflow_call:/);
    expect(top).toMatch(/\n {2}workflow_dispatch:/);
    expect(top).toMatch(/\n {2}schedule:\n {4}- cron: "[^"]+"/);
  });

  it("only reads at the workflow level", () => {
    expect(header(CODEQL)).toMatch(/\npermissions:\n {2}contents: read\n/);
    expect(header(CODEQL)).not.toMatch(/: write/);
  });

  it("analyzes JavaScript/TypeScript with the security-extended queries and the repo config", () => {
    const init = steps(job("analyze", CODEQL)).find((s) =>
      s.startsWith("uses: github/codeql-action/init@"),
    );
    expect(init).toMatch(/languages: javascript-typescript/);
    expect(init).toMatch(/queries: security-extended/);
    expect(init).toMatch(/config-file: \.\/\.github\/codeql\/codeql-config\.yml/);
    expect(readIfExists(".github/codeql/codeql-config.yml")).toMatch(/^name: /m);
    expect(
      steps(job("analyze", CODEQL)).some((s) =>
        s.startsWith("uses: github/codeql-action/analyze@"),
      ),
    ).toBe(true);
  });

  it("grants security-events: write to the analyze job only", () => {
    expect(job("analyze", CODEQL)).toMatch(
      /\n {4}permissions:\n(?: {6}.+\n)* {6}security-events: write\n/,
    );
    expect(CODEQL.match(/security-events: write/g)).toHaveLength(1);
  });
});

describe("codeql workflow (#81 AC3: high findings fail the job)", () => {
  it("writes the SARIF to a folder and runs the gate on it after analyze", () => {
    const all = steps(job("analyze", CODEQL));
    const analyze = all.findIndex((s) => s.startsWith("uses: github/codeql-action/analyze@"));
    const gateStep = all.findIndex((s) =>
      /bash \.github\/scripts\/codeql-gate\.sh sarif-results/.test(s),
    );
    expect(all[analyze]).toMatch(/output: sarif-results/);
    expect(gateStep).toBeGreaterThan(analyze);
  });
});

describe("codeql workflow (#81 AC4: weekly dependency scan)", () => {
  it("runs npm audit --audit-level=high on scheduled and manual runs only", () => {
    const audit = job("audit", CODEQL);
    expect(audit).toMatch(
      /\n {4}if: github\.event_name == 'schedule' \|\| github\.event_name == 'workflow_dispatch'\n/,
    );
    expect(steps(audit).some((s) => /^run: npm audit --audit-level=high$/m.test(s))).toBe(true);
  });
});

describe("dependency-review (#81 AC5: PRs cannot add vulnerable dependencies)", () => {
  it("runs on pull requests only, with read-only access", () => {
    const review = job("dependency-review");
    expect(review).toMatch(/\n {4}if: github\.event_name == 'pull_request'\n/);
    expect(review).toMatch(/\n {4}permissions:\n {6}contents: read\n(?! {6})/);
  });

  it("fails on high or critical advisories", () => {
    const action = steps(job("dependency-review")).find((s) =>
      s.startsWith("uses: actions/dependency-review-action@"),
    );
    expect(action).toMatch(/fail-on-severity: high/);
  });
});

describe("deploys wait for security scans (#81 AC6)", () => {
  /** The job names in a job's `needs: [...]`. */
  const needs = (name: string): string[] =>
    (job(name).match(/\n {4}needs: \[([^\]]*)\]/)?.[1] ?? "").split(",").map((n) => n.trim());

  it("calls the CodeQL workflow with security-events: write", () => {
    const codeql = job("codeql");
    expect(codeql).toMatch(/\n {4}uses: \.\/\.github\/workflows\/codeql\.yml\n/);
    expect(codeql).toMatch(/\n {4}permissions:\n(?: {6}.+\n)* {6}security-events: write\n/);
  });

  it("makes both deploys wait for CodeQL", () => {
    expect(needs("deploy-preview")).toContain("codeql");
    expect(needs("deploy-production")).toContain("codeql");
  });

  // The dependency graph is on now (#82), so the preview waits for dependency review again, as
  // #81 planned. Production cannot: the job runs on PRs only, and a skipped need would skip it.
  it("makes the preview deploy wait for dependency review, but not production (PR-only job)", () => {
    expect(needs("deploy-preview")).toContain("dependency-review");
    expect(needs("deploy-production")).not.toContain("dependency-review");
  });

  it("still runs dependency review on PRs", () => {
    expect(job("dependency-review")).toMatch(/\n {4}if: github\.event_name == 'pull_request'\n/);
  });
});

describe("CodeQL config cannot quietly weaken the gate (#81 security review Low 1)", () => {
  const CONFIG = readIfExists(".github/codeql/codeql-config.yml");

  /** The block under a top-level key, up to the next top-level key (or the end). */
  const section = (key: string): string => {
    const at = CONFIG.search(new RegExp(`^${key}:`, "m"));
    if (at === -1) return "";
    const rest = CONFIG.slice(at).split("\n").slice(1);
    const end = rest.findIndex((line) => /^\S/.test(line));
    return (end === -1 ? rest : rest.slice(0, end)).join("\n");
  };

  /** Folders our own code lives in that CodeQL may skip: generated code only. */
  const ALLOWED_IGNORES_UNDER_SRC = ["src/server/generated"];

  it("does not limit the scan to some paths", () => {
    expect(CONFIG).not.toMatch(/^paths:/m);
  });

  it("never ignores our own source (src/, except generated code) or everything", () => {
    const ignores = [
      ...section("paths-ignore").matchAll(/^\s+- "?([^"#\n]+?)"?\s*(?:#.*)?$/gm),
    ].map(([, path]) => path.replace(/^\.?\//, ""));
    expect(ignores.length).toBeGreaterThan(0);
    const bad = ignores.filter(
      (path) =>
        /^[*/]+$/.test(path) ||
        /^\*\*\/\*\.(?:ts|tsx|js|jsx|mjs|cjs)$/.test(path) ||
        ((path === "src" || path.startsWith("src/") || path.startsWith("src*")) &&
          !ALLOWED_IGNORES_UNDER_SRC.includes(path)),
    );
    expect(bad).toEqual([]);
  });

  it("gives a reason for every query it excludes", () => {
    const filters = section("query-filters");
    const excludes = filters.split(/\n(?= {2}- )/).filter((item) => /^ {2}- exclude:/.test(item));
    expect(excludes.filter((item) => !/# reason: \S/.test(item))).toEqual([]);
  });
});

describe("CODEOWNERS (#81 security review Low 1: CI changes get a named reviewer)", () => {
  const OWNERS = readIfExists(".github/CODEOWNERS");

  it("names owners for .github/, which holds the workflows, the CodeQL config and the gate", () => {
    expect(OWNERS).toMatch(/^\/\.github\/ +@\S+/m);
  });
});

describe("preview comment jobs (#82 AC6)", () => {
  const COMMENT_JOBS = ["preview-building", "preview-comment"];

  /** Every job name in ci.yml (two-space keys under `jobs:`). */
  const jobNames = (): string[] =>
    [...CI.slice(CI.indexOf("\njobs:\n")).matchAll(/\n {2}([a-z][a-z0-9-]*):\n/g)].map(
      ([, name]) => name,
    );

  it.each(COMMENT_JOBS)("%s runs only for same-repo PRs, never for Dependabot", (name) => {
    const text = job(name);
    expect(text).toMatch(/github\.event_name == 'pull_request'/);
    expect(text).toMatch(
      /github\.event\.pull_request\.head\.repo\.full_name == github\.repository/,
    );
    expect(text).toMatch(/github\.actor != 'dependabot\[bot\]'/);
  });

  it.each(COMMENT_JOBS)("%s may read code and write PR comments, nothing else", (name) => {
    expect(job(name)).toMatch(
      /\n {4}permissions:\n {6}contents: read\n {6}pull-requests: write\n(?! {6})/,
    );
  });

  it.each(COMMENT_JOBS)("%s never sees the Vercel token and keeps no git credentials", (name) => {
    expect(job(name)).not.toMatch(/VERCEL/);
    const checkouts = steps(job(name)).filter((s) => s.startsWith("uses: actions/checkout@"));
    expect(checkouts).toHaveLength(1);
    expect(checkouts[0]).toMatch(/persist-credentials: false/);
  });

  it("only the AI review and the preview comment jobs can write to PRs", () => {
    const writers = jobNames().filter((name) => /pull-requests: write/.test(job(name)));
    expect(writers.sort()).toEqual(["ai-review", ...COMMENT_JOBS].sort());
  });

  it("marks the comment as building as soon as the run starts", () => {
    const text = job("preview-building");
    expect(text).not.toMatch(/\n {4}needs:/);
    expect(
      steps(text).some((s) => /bash \.github\/scripts\/preview-comment\.sh post building/.test(s)),
    ).toBe(true);
  });

  it("writes the result after the preview deploy, unless the run was cancelled", () => {
    const text = job("preview-comment");
    const needs = (text.match(/\n {4}needs: \[([^\]]*)\]\n/)?.[1] ?? "")
      .split(",")
      .map((n) => n.trim());
    expect(needs).toContain("deploy-preview");
    // Security review Low 1: a late "building" must never overwrite the result of the same run.
    expect(needs).toContain("preview-building");
    expect(text).toMatch(/!cancelled\(\)/);
    const post = steps(text).find((s) =>
      /bash \.github\/scripts\/preview-comment\.sh post /.test(s),
    );
    expect(post).toMatch(/needs\.deploy-preview\.result/);
    expect(post).toMatch(/PREVIEW_URL: \$\{\{ needs\.deploy-preview\.outputs\.url \}\}/);
  });

  it("deploy-preview hands its URL to the comment job and still cannot write to PRs", () => {
    const text = job("deploy-preview");
    expect(text).toMatch(/\n {4}outputs:\n {6}url: \$\{\{ steps\.deploy\.outputs\.url \}\}\n/);
    expect(text).not.toMatch(/pull-requests: write/);
  });

  it("the comment script starts every comment with the marker", () => {
    expect(readIfExists(".github/scripts/preview-comment.sh")).toContain(
      'MARKER="<!-- tipfair-preview -->"',
    );
  });

  it("keeps the workflow default read-only", () => {
    expect(header(CI)).toMatch(/\npermissions:\n {2}contents: read\n/);
    expect(header(CI)).not.toMatch(/: write/);
  });
});

describe("preview comment writes run one at a time per PR (#82 security review Low 2)", () => {
  it.each(["preview-building", "preview-comment"])(
    "%s shares one per-PR concurrency group and is never cancelled mid-write",
    (name) => {
      expect(job(name)).toMatch(
        /\n {4}concurrency:\n {6}group: preview-comment-\$\{\{ github\.event\.pull_request\.number \}\}\n {6}cancel-in-progress: false\n/,
      );
    },
  );
});
