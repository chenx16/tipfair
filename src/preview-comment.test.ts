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

describe("render building (#82 AC3)", () => {
  const previous = (): string =>
    render("success", { PREVIEW_URL: OLD_URL, HEAD_SHA: OLD_SHA }).stdout;

  it("says the new commit is building and links the run", () => {
    const body = render("building", {}, previous()).stdout;
    expect(body.startsWith("<!-- tipfair-preview -->\n")).toBe(true);
    expect(body).toMatch(/Building preview/);
    expect(body).toContain("`0123456`");
    expect(body).toContain(`(${RUN_URL})`);
  });

  it("shows the previous URL marked outdated, with the commit it was built from", () => {
    const body = render("building", {}, previous()).stdout;
    expect(body).toContain(OLD_URL);
    expect(body).toContain("outdated (built from `fedcba9`)");
    expect(body).not.toContain(`Preview: ${OLD_URL}`);
  });

  it("keeps the previous data line, so another push still finds the last real preview", () => {
    const once = render("building", {}, previous()).stdout;
    const twice = render("building", { HEAD_SHA: "1".repeat(40) }, once).stdout;
    expect(twice).toContain(`<!-- tipfair-preview-data url=${OLD_URL} sha=${OLD_SHA} -->`);
    expect(twice).toContain("outdated (built from `fedcba9`)");
  });

  it("with no previous preview, just says building", () => {
    const body = render("building", {}, "").stdout;
    expect(body).toMatch(/Building preview/);
    expect(body).not.toContain("vercel.app");
  });

  it("ignores a previous data line whose URL is not a Vercel preview", () => {
    const forged = `<!-- tipfair-preview -->\n<!-- tipfair-preview-data url=https://evil.example sha=${OLD_SHA} -->\n`;
    const body = render("building", {}, forged).stdout;
    expect(body).not.toContain("evil.example");
  });
});

describe("render refuses bad inputs (#82 AC4)", () => {
  it.each([
    "https://evil.example",
    "http://tipfair-abc.vercel.app",
    "https://tipfair-abc.vercel.app.evil.com",
    "https://tipfair-abc.vercel.app/path",
    "https://a.vercel.app) [click](https://evil.example",
    "",
  ])("refuses the preview URL %j", (url) => {
    const run = render("success", { PREVIEW_URL: url });
    expect(run.status).not.toBe(0);
    expect(run.stdout).toBe("");
  });

  it.each(["success", "failure", "skipped", "building"])(
    "%s refuses a HEAD_SHA that is not a full commit SHA",
    (state) => {
      const run = render(state, { HEAD_SHA: "main" });
      expect(run.status).not.toBe(0);
      expect(run.stdout).toBe("");
    },
  );

  it.each(["success", "failure", "skipped", "building"])(
    "%s refuses a run link outside github.com",
    (state) => {
      const run = render(state, { RUN_URL: "https://evil.example/run" });
      expect(run.status).not.toBe(0);
      expect(run.stdout).toBe("");
    },
  );
});
