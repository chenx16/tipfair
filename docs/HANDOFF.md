# TipFair — Handoff

Current status for whoever picks up next. Last updated: Fri Dec 11, 2026. Keep this file current when
you finish or hand off work.

Setup and workflow: see the "Getting started" section in [README.md](../README.md).

## Done

| Item | Issue | PR |
|---|---|---|
| S1-1 Neon Postgres + Prisma schema | [#17](https://github.com/chenx16/tipfair/issues/17) | [#35](https://github.com/chenx16/tipfair/pull/35) |
| S1-4 GitHub Actions CI/CD pipeline (8 stages) | [#20](https://github.com/chenx16/tipfair/issues/20) | [#36](https://github.com/chenx16/tipfair/pull/36) |
| S1-5 Claude Code hooks + Gitleaks pre-commit | [#21](https://github.com/chenx16/tipfair/issues/21) | [#37](https://github.com/chenx16/tipfair/pull/37) |
| S1-6 `/create-pr` skill + `security-reviewer` agent | [#22](https://github.com/chenx16/tipfair/issues/22) | [#38](https://github.com/chenx16/tipfair/pull/38) |
| S1-3 Deploy to Vercel (live at https://tipfair-brown.vercel.app; CI runs `prisma migrate deploy` before the production deploy) | [#19](https://github.com/chenx16/tipfair/issues/19) | see #19 |
| S1-9 CLAUDE.md split into `docs/claude/security.md` (OWASP Top 10) + `docs/claude/testing.md`; stack updated; PRD lists all 9 stories; Story 9 is the non-AI rule builder | [#25](https://github.com/chenx16/tipfair/issues/25) | this PR |

## Next — Xinlai, Sprint 1

1. **S1-2 Auth.js Google sign-in + role guard — [#18](https://github.com/chenx16/tipfair/issues/18).** The worktree `~/tipfair-auth` already
   exists on `feat/18-auth-roles`. Sync it with `git merge main`, **not rebase**, to keep the
   parallel-branch history.
2. **S1-7 Create venue and invite users with roles — [#23](https://github.com/chenx16/tipfair/issues/23)**
3. **S1-8 Save a shift and approve its split — [#24](https://github.com/chenx16/tipfair/issues/24)**

## Sprint 2 — Qiong, from Sat Dec 12

- S2-1 to S2-7: [#26](https://github.com/chenx16/tipfair/issues/26), [#27](https://github.com/chenx16/tipfair/issues/27), [#28](https://github.com/chenx16/tipfair/issues/28), [#29](https://github.com/chenx16/tipfair/issues/29), [#30](https://github.com/chenx16/tipfair/issues/30),
  [#31](https://github.com/chenx16/tipfair/issues/31), [#32](https://github.com/chenx16/tipfair/issues/32)

Shared:

- S2-8 Raise test coverage to 70%+ — [#33](https://github.com/chenx16/tipfair/issues/33)
- S2-9 Final deliverables (README, blog, video, reflections, showcase) — [#34](https://github.com/chenx16/tipfair/issues/34)

## Known follow-ups

- **Docs rule (from S1-9):** any PR that changes the stack, conventions, data model or security rules
  updates CLAUDE.md (or `docs/claude/*.md`) and this file in the same PR. S1-2 should add `requireRole`
  and Auth.js to the CLAUDE.md stack and project state when it lands.

- CSV export (`src/lib/export/split-csv.ts`) neutralises `=`, `+`, `-`, `@` but not cells starting with
  tab or carriage return; extend the regex to `/^[=+\-@\t\r]/` with a test (security-reviewer, #25).
- CI preview deploy job sets `VERCEL_TOKEN` at job level; scope it to the deploy steps as #19 did for
  production. Needs a careful human review (workflow PRs skip the Claude review).
- Confirm the Vercel Preview environment uses a separate Neon branch, not the production database.

- S1-3 asks for `AUTH_SECRET` and the Google OAuth keys to be set in Vercel. Add them in the Vercel
  project settings as part of S1-2 (#18); they are not set from CI.

- The `.env` deny rules in `.claude/settings.json` block Claude's Read tool, but do not stop
  `cat .env` through Bash.
