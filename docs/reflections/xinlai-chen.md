# Individual Reflection — Xinlai Chen

**Project:** TipFair (CS6983 Project 3, Team 10) · **Role:** Sprint 1 builder (infrastructure, auth,
CI/CD, Claude Code setup), Sprint 2 reviewer

## What I built

In Sprint 1 I built the foundation that Qiong's Sprint 2 features stand on: the Neon Postgres + Prisma
schema, Google sign-in with Auth.js and a server-side `requireRole` guard, the eight-stage GitHub
Actions pipeline with Vercel preview and production deploys, and the Claude Code setup itself. That
setup included `CLAUDE.md` with `@imports`, the `/create-pr` skill, the `security-reviewer` sub-agent,
and the hooks. I finished with two features built in parallel in separate git worktrees: venues and
invites (S1-7) and saving and approving a shift (S1-8).

## What I learned about working with Claude Code

**Context is the product.** The most valuable file in the repo is not code; it is `CLAUDE.md`. Once I
split it into imports (the PRD, an OWASP Top 10 mapping, the testing rules, and `HANDOFF.md`), every
new session started from the same rules: money in integer cents, role checks on the server, red
commits before green. `HANDOFF.md` turned out to be the best memory we had. It let Qiong pick up
Sprint 2 from the docs alone.

**Rules that matter belong in hooks, not prose.** Text in `CLAUDE.md` is guidance; a hook is a guarantee.
I moved the rules I could not afford to break into `.claude/settings.json`: a PreToolUse hook that
blocks edits to `.env*`, migrations and the lockfile, a PostToolUse hook that formats and lints every
edit, and a Stop hook that runs the tests before Claude can say it is done. Even in auto mode, the
permission rules on `git push` and `prisma migrate` still stopped and asked me. The skill describes the
workflow; the settings set the boundary.

**Skills get good through real use.** `/create-pr` started as a checklist. Running it on real PRs showed
what was missing: the security review had to run before the PR, the AI disclosure needed a real "human
review" line, and the skill had to state clearly when it may run. Each change is in its changelog.

**A security agent is worth its setup time.** The `security-reviewer` agent reads each diff against our
OWASP mapping with read-only Bash. Its most useful finding in my sprint was that Google sign-ins with
an unverified email could accept an invite meant for that address. I fixed it test-first in #49, and
the `signIn` callback now fails closed.

**CI is part of the product.** Some of my hardest problems were environment problems: a Node version
mismatch, an npm version that dropped Linux packages from the lockfile, and a Prisma config that needed
a database URL just to install. Pinning the toolchain fixed them and became a README
section, so Qiong's setup took minutes.

## Working as a pair

We split the work in sequence instead of in parallel: I built first, then Qiong built while I reviewed.
That meant neither of us blocked the other. Reviewing Sprint 2 with Qiong's `/review-pr` skill was a
good example of a skill made by one partner and used by the other.

## What I would do again

Write the domain rules down before the code, put the non-negotiable ones in hooks and tests, and keep
the human decision points: approving plans, approving review comments, and filling in the "human
review" line honestly. The AI wrote most of the code; my job was deciding what correct meant and
building the checks that prove it.
