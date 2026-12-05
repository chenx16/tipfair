# HW5 Retrospective — Custom Skill + MCP Integration

Xinlai Chen · TipFair (https://github.com/chenx16/tipfair)

## 1. How did the custom skill change my workflow?

In HW4 I ran the Explore → Plan → Implement → Commit loop and strict TDD by typing the same long instructions into Claude Code every time: explore first, wait for my approval, write one failing test, commit it as red, and so on. If I forgot a line, Claude skipped a step. The `/add-feature` skill turned that whole routine into one command. `/add-feature 7` now reads the GitHub issue, creates a `feat/<issue>-<name>` branch, explores, writes a plan with one test per acceptance criterion, waits for my approval, runs red/green/refactor with issue-tagged commits, checks lint, typecheck and tests, and opens a PR with an AI-disclosure section.

The tasks that became easier were the ones I used to forget. Branch naming, commit message format, running `typecheck` at the end and writing the PR body all happen the same way every time now. My job moved from typing instructions to making decisions: approving plans and answering the questions the skill made Claude ask.

**What v1 → v2 taught me.** Running v1 on issue #7 (per-role totals) worked, but it exposed four real gaps:

- **An ambiguous issue.** "Role" could mean the app's permission roles or job roles like server and bartender. v1 had no step to catch this; Claude only noticed while writing the plan.
- **A wrong plan.** The plan said "no existing test changes", but adding a second table broke two existing `findByRole("table")` queries. Claude correctly stopped, because v1 said never to edit an existing test, but v1 did not separate changing a test's *selector* from changing what it *asserts*.
- **Fake red steps.** Two acceptance criteria passed as soon as their tests were written, because earlier code already satisfied them. v1 assumed every criterion starts red.
- **Missing reporting.** Claude reported test changes and plan deviations on its own, but v1 never asked for them.

v2 fixed each one: an ambiguity check in Explore that stops before planning, an "Existing tests at risk" section in the plan, a precise rule that allows selector updates but not assertion changes, explicit **guard tests** with their own `(guard)` commits, a stub-first red step, and two new summary fields. The changes are recorded in `.claude/skills/add-feature/CHANGELOG.md`.

The second run, issue #8 (CSV export), showed v2 working. Before planning, Claude stopped with three questions I would not have thought to ask: plain `1234.56` or `$1,234.56` for spreadsheets, disabled or hidden button, and whether to guard against CSV formula injection (names starting with `=`, `+`, `-`, `@`). The plan included an "Existing tests at risk: none" section with a reason, and the git history has two separate `(guard)` commits. The lesson for me was that a skill is not finished when it is written. It gets better by running it on real work and turning each surprise into a rule.

One thing the skill did not control was safety. I ran in auto mode, so most commands ran without asking me. But when Claude tried to `git push`, the rule I set in `.claude/settings.json` in HW4 overrode auto mode and asked me first. The skill defines the workflow; the permission settings are the hard boundary. I want both.

## 2. What did MCP integration enable that wasn't possible before?

Before MCP, Claude could only test TipFair in Vitest with jsdom, which has no real file downloads, no `URL.createObjectURL` and no `Blob.text()`. For issue #8 that meant the Export CSV button could only be tested with stubs, and the `/add-feature` summary honestly listed "the download has only been tested in jsdom, not in a real browser" as a follow-up.

The Playwright MCP server closed that gap. I added it with `claude mcp add --scope project`, so the configuration lives in `.mcp.json` and anyone who clones the repo gets it. Claude then opened the real page in Chromium, confirmed the button was disabled before a preview, filled in Alice and `=Bob`, clicked Preview split, captured the real `shift-split.csv` download, and confirmed that `'=Bob` was guarded. It saved a screenshot as proof. Then it turned the same flow into `e2e/export-csv.spec.ts`, which passes with `npm run test:e2e`.

So MCP did two things: it let Claude *see and use* the running app the way a manager would, and it turned that one-off check into a repeatable end-to-end test. Along the way Claude also noticed that CLAUDE.md said `tests/e2e/` while the real folder was `e2e/`, and that the project-state line was out of date, so I had it fix both.

## 3. What would I build next?

- **Hooks.** A PostToolUse hook that runs Prettier and ESLint on every edited file, a PreToolUse hook that blocks any read or edit of `.env*` files, and a Stop hook that runs `npm test` so Claude cannot report "done" with failing tests. Right now those rules exist only as text in the skill, and text can be ignored; a hook cannot.
- **A security-reviewer sub-agent.** The formula-injection question showed that security issues appear in small features. A sub-agent that reviews each PR against the OWASP Top 10 would catch them without relying on me to think of them.
- **More skills.** A `/review` skill that applies the C.L.E.A.R. framework to a PR, so my partner and I review each other's work the same way in P3, and a `/e2e` skill that packages the MCP explore-then-write-a-test flow from this assignment.
- **Pinning the MCP server.** `.mcp.json` currently runs `@playwright/mcp@latest`. For a shared repo I would pin an exact version, so a new release cannot change what runs on my machine without review.
- **Parallel work.** With two issues in flight, git worktrees would let two Claude sessions build features side by side without branch conflicts.
