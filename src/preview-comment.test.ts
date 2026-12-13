// @vitest-environment node
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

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
      NODE_ENV: "test",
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

/**
 * A fake `gh` on the PATH: answers the head-SHA and comment-list calls from env, and logs every
 * call's arguments (NUL-separated; calls end with an ASCII record separator, since bodies hold newlines) so the test can see what was written.
 */
const FAKE_GH = `#!/usr/bin/env bash
printf '%s\\0' "$@" >> "$FAKE_LOG"
printf '\\036' >> "$FAKE_LOG"
case "$*" in
  *"/pulls/"*)
    n=$(( $(cat "$FAKE_LOG.pulls" 2>/dev/null || echo 0) + 1 ))
    echo "$n" > "$FAKE_LOG.pulls"
    if [ "$n" -ge 2 ] && [ -n "\${FAKE_HEAD_SHA_LATER:-}" ]; then
      printf '%s\\n' "$FAKE_HEAD_SHA_LATER"
    else
      printf '%s\\n' "$FAKE_HEAD_SHA"
    fi
    ;;
  *"--paginate"*) printf '%s' "$FAKE_COMMENTS" ;;
  *) echo '{}' ;;
esac
`;

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

interface Comment {
  id: number;
  login: string;
  body: string;
}

function post(
  state: string,
  {
    comments = [],
    head = SHA,
    headLater = "",
    env = {},
  }: { comments?: Comment[]; head?: string; headLater?: string; env?: Record<string, string> } = {},
): { status: number | null; calls: string[][]; stderr: string } {
  const dir = mkdtempSync(join(tmpdir(), "preview-comment-"));
  dirs.push(dir);
  writeFileSync(join(dir, "gh"), FAKE_GH);
  chmodSync(join(dir, "gh"), 0o755);
  const log = join(dir, "calls.log");
  writeFileSync(log, "");
  const run = spawnSync("bash", [SCRIPT, "post", state], {
    encoding: "utf8",
    env: {
      NODE_ENV: "test",
      PATH: `${dir}:${process.env.PATH ?? ""}`,
      FAKE_LOG: log,
      FAKE_HEAD_SHA: head,
      FAKE_HEAD_SHA_LATER: headLater,
      FAKE_COMMENTS: JSON.stringify(
        comments.map(({ id, login, body }) => ({ id, user: { login }, body })),
      ),
      GH_TOKEN: "fake",
      REPO: "chenx16/tipfair",
      PR_NUMBER: "82",
      PREVIEW_URL: URL,
      HEAD_SHA: SHA,
      RUN_URL,
      NOW,
      ...env,
    },
  });
  const calls = readFileSync(log, "utf8")
    .split("\u001e")
    .filter(Boolean)
    .map((record) => record.split("\0").filter((arg) => arg !== ""));
  return { status: run.status, calls, stderr: run.stderr };
}

/** The write calls (PATCH or POST) and the body each sent. */
function writes(calls: string[][]): { method: string; path: string; body: string }[] {
  return calls
    .filter((args) => args.includes("PATCH") || args.includes("POST"))
    .map((args) => ({
      method: args.includes("PATCH") ? "PATCH" : "POST",
      path: args.find((a) => a.startsWith("repos/")) ?? "",
      body: (args.find((a) => a.startsWith("body=")) ?? "").slice("body=".length),
    }));
}

const BOT = "github-actions[bot]";

describe("post (#82 AC5: one comment, updated in place)", () => {
  it("updates the bot's existing preview comment", () => {
    const old = render("failure").stdout;
    const run = post("success", { comments: [{ id: 7, login: BOT, body: old }] });
    expect(run.status).toBe(0);
    const [write, ...rest] = writes(run.calls);
    expect(rest).toEqual([]);
    expect(write).toMatchObject({
      method: "PATCH",
      path: "repos/chenx16/tipfair/issues/comments/7",
    });
    expect(write.body).toContain(`Preview: ${URL}`);
  });

  it("creates the comment when there is none", () => {
    const run = post("success", { comments: [{ id: 3, login: BOT, body: "Another bot comment" }] });
    expect(writes(run.calls)).toEqual([
      expect.objectContaining({ method: "POST", path: "repos/chenx16/tipfair/issues/82/comments" }),
    ]);
  });

  it("never edits someone else's comment that copies the marker", () => {
    const fake = render("success").stdout;
    const run = post("success", { comments: [{ id: 9, login: "mallory", body: fake }] });
    expect(writes(run.calls).map((w) => w.method)).toEqual(["POST"]);
  });

  it("writes nothing when the PR has moved on to a newer commit", () => {
    const run = post("success", { head: OLD_SHA });
    expect(run.status).toBe(0);
    expect(writes(run.calls)).toEqual([]);
  });

  it("posts a failure, not a URL, when the deploy output is not a Vercel URL", () => {
    const run = post("success", { env: { PREVIEW_URL: "https://evil.example" } });
    const [write] = writes(run.calls);
    expect(write.body).toMatch(/Preview deploy failed/);
    expect(write.body).not.toContain("evil.example");
  });

  it("building keeps the previous preview from the existing comment, marked outdated", () => {
    const old = render("success", { PREVIEW_URL: OLD_URL, HEAD_SHA: OLD_SHA }).stdout;
    const run = post("building", { comments: [{ id: 7, login: BOT, body: old }] });
    const [write] = writes(run.calls);
    expect(write.method).toBe("PATCH");
    expect(write.body).toContain("outdated (built from `fedcba9`)");
    expect(write.body).toContain(OLD_URL);
  });

  it("refuses a repo or PR number that is not one", () => {
    expect(post("success", { env: { PR_NUMBER: "82; rm -rf /" } }).status).not.toBe(0);
    expect(post("success", { env: { REPO: "../../evil" } }).status).not.toBe(0);
  });
});

describe("post re-checks the PR head right before writing (#82 security review Low 1)", () => {
  it("writes nothing when a push lands after the first check", () => {
    const run = post("success", { headLater: OLD_SHA });
    expect(run.status).toBe(0);
    expect(writes(run.calls)).toEqual([]);
  });

  it("still writes when the head has not moved", () => {
    const run = post("success", { headLater: SHA });
    expect(writes(run.calls)).toHaveLength(1);
  });
});

describe("building never hides a finished preview of the same commit (#82 security review Low 1)", () => {
  it("writes nothing when the comment already shows a preview built from HEAD_SHA", () => {
    const done = render("success").stdout;
    const run = post("building", { comments: [{ id: 7, login: BOT, body: done }] });
    expect(run.status).toBe(0);
    expect(writes(run.calls)).toEqual([]);
  });

  it("still marks a preview from an older commit as outdated", () => {
    const old = render("success", { PREVIEW_URL: OLD_URL, HEAD_SHA: OLD_SHA }).stdout;
    const run = post("building", { comments: [{ id: 7, login: BOT, body: old }] });
    expect(writes(run.calls)).toHaveLength(1);
  });
});

describe("post cleans up duplicate preview comments (#82 security review Low 2)", () => {
  /** The comment ids the script deleted. */
  const deleted = (calls: string[][]): string[] =>
    calls
      .filter((args) => args.includes("DELETE"))
      .map((args) => (args.find((a) => a.startsWith("repos/")) ?? "").split("/").pop() ?? "");

  it("updates the oldest bot comment and deletes the bot's other preview comments", () => {
    const body = render("failure").stdout;
    const run = post("success", {
      comments: [
        { id: 7, login: BOT, body },
        { id: 8, login: "mallory", body },
        { id: 9, login: BOT, body },
        { id: 10, login: BOT, body: "Some other bot comment" },
      ],
    });
    expect(writes(run.calls)).toEqual([
      expect.objectContaining({ method: "PATCH", path: "repos/chenx16/tipfair/issues/comments/7" }),
    ]);
    expect(deleted(run.calls)).toEqual(["9"]);
  });

  it("deletes nothing when there is a single preview comment", () => {
    const run = post("success", {
      comments: [{ id: 7, login: BOT, body: render("failure").stdout }],
    });
    expect(deleted(run.calls)).toEqual([]);
  });
});
