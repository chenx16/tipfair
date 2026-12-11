# TipFair — Handoff

Current status for whoever picks up next. Last updated: Fri Dec 11, 2026 (S1-7). Keep this file current when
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
| S1-2 Auth.js Google sign-in (Prisma adapter, database sessions), `requireRole` / `requireUser` guards, landing page, protected `/dashboard`, `auth` migration | [#18](https://github.com/chenx16/tipfair/issues/18) | see #18 |
| S1-7 Create venue (creator becomes OWNER, default job roles Server 1.0 / Busser 0.5 + HOURS_X_POINTS rule), owner-only invites by email (hashed single-use 7-day demo links, `Invite` model + `invites` migration), accept invite, owner-only MANAGER ↔ STAFF role changes (audited), members page for OWNER/MANAGER; signed-in e2e with a Postgres service in CI; `next-auth` pinned to `5.0.0-beta.32` | [#23](https://github.com/chenx16/tipfair/issues/23) | see #23 |
| S1-9 CLAUDE.md split into `docs/claude/security.md` (OWASP Top 10) + `docs/claude/testing.md`; stack updated; PRD lists all 9 stories; Story 9 is the non-AI rule builder | [#25](https://github.com/chenx16/tipfair/issues/25) | this PR |

## Next — Xinlai, Sprint 1

1. **S1-8 Save a shift and approve its split — [#24](https://github.com/chenx16/tipfair/issues/24).** Add
   `requireRole(venueId, ["OWNER", "MANAGER"])` to the shift actions and remove `preview-shift-split.ts`
   from the allow-list in `src/server/server-guard.test.ts`. From S1-7: STAFF members have a job role
   (`Membership.staffRoleId` → `StaffRole.points`) for hours × points; every venue created in the app has
   Server 1.0 / Busser 0.5. Gate manager pages like `/venues/[venueId]/members` does
   (`requireRole(venueId, ["OWNER", "MANAGER"])` → "Not allowed"), and reuse `e2e/helpers/session.ts`
   (`signInAs`) for the manager → staff e2e test.

## Sprint 2 — Qiong, from Sat Dec 12

- S2-1 to S2-7: [#26](https://github.com/chenx16/tipfair/issues/26), [#27](https://github.com/chenx16/tipfair/issues/27), [#28](https://github.com/chenx16/tipfair/issues/28), [#29](https://github.com/chenx16/tipfair/issues/29), [#30](https://github.com/chenx16/tipfair/issues/30),
  [#31](https://github.com/chenx16/tipfair/issues/31), [#32](https://github.com/chenx16/tipfair/issues/32)

Shared:

- S2-8 Raise test coverage to 70%+ — [#33](https://github.com/chenx16/tipfair/issues/33)
- S2-9 Final deliverables (README, blog, video, reflections, showcase) — [#34](https://github.com/chenx16/tipfair/issues/34)

## Known follow-ups

- **Docs rule (from S1-9):** any PR that changes the stack, conventions, data model or security rules
  updates CLAUDE.md (or `docs/claude/*.md`) and this file in the same PR.
- Check that `.env.example` lists `AUTH_SECRET`, `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` (names only).
  Claude does not open `.env*` files, so this was not checked in S1-2.
- Signing in on a Vercel **preview** deploy needs that preview URL in the Google OAuth redirect URIs (or
  test sign-in on production / localhost only).
- `/add-feature` and `/create-pr` are v2.2: they merge a PR only when the user explicitly asked for it in
  that session (see their CHANGELOGs).

- CSV export (`src/lib/export/split-csv.ts`) neutralises `=`, `+`, `-`, `@` but not cells starting with
  tab or carriage return; extend the regex to `/^[=+\-@\t\r]/` with a test (security-reviewer, #25).
- CI preview deploy job sets `VERCEL_TOKEN` at job level; scope it to the deploy steps as #19 did for
  production. Needs a careful human review (workflow PRs skip the Claude review).
- Confirm the Vercel Preview environment uses a separate Neon branch, not the production database.

- **S1-7 follow-ups:**
  - Signed-in pages log `Route "...": Next.js encountered the unstable value crypto.getRandomValues() while
    prerendering` (dev and `next start`), already on `/dashboard` before S1-7. Pages render fine. Likely Auth.js
    or the pg SCRAM handshake running in the Cache Components runtime prefetch; try `await connection()` in
    `requireUser()` before `auth()`.
  - Invites cannot be revoked yet, and the pending-invites list refreshes only on reload (no `refresh()` after
    `createInvite`).
  - The member role form still shows the job-role select when MANAGER is chosen (the server drops it).
  - `toFieldErrors` lives in `shift-preview-schema.ts`; move it to a shared validation module once S1-8 lands
    (not moved in S1-7 to avoid conflicts with the parallel S1-8 branch).
  - `prisma/seed.ts` still has its own copy of the default job roles; it could use
    `src/server/venues/default-venue-setup.ts`.
  - Workflow change (`ci.yml` e2e job: Postgres service, migrate + seed, generated `AUTH_SECRET`) needs a human
    review: workflow PRs skip the Claude review.

- The `.env` deny rules in `.claude/settings.json` block Claude's Read tool, but do not stop
  `cat .env` through Bash.
