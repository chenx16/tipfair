// @vitest-environment node
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The PR preview comment (#82): `.github/scripts/preview-comment.sh render <state>` prints the
 * comment's markdown from env vars (no network); `post <state>` creates or updates the one
 * comment through `gh api`.
 */
const SCRIPT = join(process.cwd(), ".github/scripts/preview-comment.sh");

const SHA = "0123456789abcdef0123456789abcdef01234567";
const OLD_SHA = "fedcba9876543210fedcba9876543210fedcba98";
const URL = "https://tipfair-abc123-team.vercel.app";
const OLD_URL = "https://tipfair-old999-team.vercel.app";
const RUN_URL = "https://github.com/chenx16/tipfair/actions/runs/123";
const NOW = "2026-12-13 14:05 UTC";

interface Run {
  status: number | null;
  stdout: string;
  stderr: string;
}

function render(state: string, env: Record<string, string> = {}, stdin = ""): Run {
  const run = spawnSync("bash", [SCRIPT, "render", state], {
    encoding: "utf8",
    input: stdin,
    env: {
      PATH: process.env.PATH ?? "",
      PREVIEW_URL: URL,
      HEAD_SHA: SHA,
      RUN_URL,
      NOW,
      ...env,
    },
  });
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

describe("render success (#82 AC1)", () => {
  it("starts with the hidden marker, so the comment can be found again", () => {
    expect(render("success").stdout.startsWith("<!-- tipfair-preview -->\n")).toBe(true);
  });

  it("shows the URL, the commit and the time, and links the run", () => {
    const body = render("success").stdout;
    expect(body).toContain(`Preview: ${URL}`);
    expect(body).toContain("`0123456`");
    expect(body).toContain(NOW);
    expect(body).toContain(`(${RUN_URL})`);
  });

  it("keeps the URL and full commit in a hidden data line", () => {
    expect(render("success").stdout).toContain(
      `<!-- tipfair-preview-data url=${URL} sha=${SHA} -->`,
    );
  });

  it("says how sign-in works on a preview", () => {
    expect(render("success").stdout).toMatch(/sign-in works on production and localhost only/i);
  });
});

describe("render failure and skipped (#82 AC2)", () => {
  it.each(["failure", "skipped"])("%s: marker, commit, run link and sign-in note", (state) => {
    const run = render(state);
    expect(run.status).toBe(0);
    expect(run.stdout.startsWith("<!-- tipfair-preview -->\n")).toBe(true);
    expect(run.stdout).toContain("`0123456`");
    expect(run.stdout).toContain(`(${RUN_URL})`);
    expect(run.stdout).toMatch(/sign-in works on production and localhost only/i);
  });

  it("failure says the deploy failed", () => {
    expect(render("failure").stdout).toMatch(/Preview deploy failed/);
  });

  it("skipped says a required check failed, so nothing was deployed", () => {
    expect(render("skipped").stdout).toMatch(/required check failed/);
  });

  it.each(["failure", "skipped"])("%s keeps no URL, not even a hidden one", (state) => {
    const body = render(state).stdout;
    expect(body).not.toContain("vercel.app");
    expect(body).not.toContain("tipfair-preview-data");
  });
});
