# TipFair — Handoff

Current status for whoever picks up next. Last updated: Mon Dec 14, 2026 (#105 Sign out in the site header). Keep this file current when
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
| S1-8 Save a shift and approve its split: `/venues/[venueId]/shifts/new` (OWNER/MANAGER, staff picked from the venue roster, hours × StaffRole points, 1.0 if none), server-recomputed approve saving Shift/ShiftEntry/ShiftShare as APPROVED, "Your shares" on `/dashboard`; public `/shifts/preview` removed | [#24](https://github.com/chenx16/tipfair/issues/24) | see #24 |
| Reject Google sign-ins with an unverified email: `signIn` callback in `src/server/auth/auth-config.ts` allows only `account.provider === "google"` with `profile.email_verified === true` (other providers fail closed); S1-7 security review Low #1 | [#49](https://github.com/chenx16/tipfair/issues/49) | see #49 |
| S1-9 CLAUDE.md split into `docs/claude/security.md` (OWASP Top 10) + `docs/claude/testing.md`; stack updated; PRD lists all 9 stories; Story 9 is the non-AI rule builder | [#25](https://github.com/chenx16/tipfair/issues/25) | this PR |
| S2-1 Pooling rule settings: `/venues/[venueId]/settings` (OWNER edits, MANAGER reads, STAFF "Not allowed"), rule type HOURS / POINTS / HOURS_X_POINTS used by shift preview and approve (pure `applyPoolingRule`), add/edit job roles with points 0.01–99.99, audited (`pooling_rule.changed`, `staff_role.created`, `staff_role.updated`); no migration | [#26](https://github.com/chenx16/tipfair/issues/26) | see #26 |
| Approve integrity: approve refuses a split that changed since the preview (fingerprint), reads roster + rule and saves in one transaction under the venue lock (`changeMemberRole` takes it too), roster rows carry the real role to the engine; PR #62 security review Lows fixed (approve re-checks the caller's role under the lock, role changes read the member under the lock, guard test for transaction-client helpers); split engine uses exact integer weights (BigInt, hours/points at most 2 decimals) | [#61](https://github.com/chenx16/tipfair/issues/61) | see #61 |
| S2-2 Block pooling rules that pay managers or supervisors: job roles can be marked supervisor (`StaffRole.isSupervisor`, `staff_role_supervisor` migration, audited); `isPoolEligible` keeps MANAGER/OWNER/supervisors out of the shift roster, preview and approve with a tip-pool message; a MANAGER with a job role is rejected on role change and invite; forms hide the job-role select for MANAGER | [#27](https://github.com/chenx16/tipfair/issues/27) | see #27 |
| S2-3 Show the leftover-cent rule: `splitTipsDetailed` marks who got a leftover cent; preview table shows "+1¢" and a rule note; approve saves `ShiftShare.leftoverCents` (`share_leftover_cents` migration); "Your shares" shows "+1¢ leftover" with the rule; fast-check property tests (sum, floor + leftover, order, determinism); `fast-check` dev dependency | [#28](https://github.com/chenx16/tipfair/issues/28) | see #28 |
| S2-4 Staff view of their share and breakdown: approve saves `Shift.ruleType` (`shift_rule_type` migration, nullable); each row of "Your shares" opens a breakdown (total tips, hours, points, weight / total weight, share) via pure `shareWeights`; only the total weight leaves the server | [#29](https://github.com/chenx16/tipfair/issues/29) | see #29 |
| S2-5 Staff tip history by week and month: "Tip history" on `/dashboard` with a Weekly/Monthly toggle (`TipHistory`), last 12 weeks (Monday start) or months up to today (UTC), one total across venues, empty periods $0.00; pure `periodTotals` (boundary + fast-check tests), `listMyTipHistory`; no migration | [#30](https://github.com/chenx16/tipfair/issues/30) | see #30 |
| S2-6 Correct an approved shift with an audit log: `/venues/[venueId]/shifts` (approved shifts, OWNER/MANAGER) and `.../shifts/[shiftId]/correct` (edit total or hours, preview, save with a reason; recalculated under the shift's own rule and saved points), `shift.corrected` `AuditLog` rows in the same transaction, read-only `/venues/[venueId]/audit` for OWNER/MANAGER (404 for STAFF), append-only guard test; nobody corrects a shift they worked on; no migration | [#31](https://github.com/chenx16/tipfair/issues/31) | see #31 |
| S2-7 Rule builder with templates, sentence blocks and live preview: set-aside in the split engine (`splitWithSetAside`, fast-check properties; `rule_set_aside` migration: `PoolingRule.setAside*`, `Shift.setAsidePercent`, `ShiftEntry.inSetAside`) used by preview, approve, corrections and the staff breakdown; settings page shows it; OWNER-only `/venues/[venueId]/settings/builder` with 4 templates, role-ratio and set-aside sentences, a $400.00 sample preview, saved only on Approve (`approveRuleDraft`, audited) | [#32](https://github.com/chenx16/tipfair/issues/32) | see #32 |
| S2-8 Coverage: 90.09% lines; `vitest.config.ts` enforces 70% lines so CI fails below it (guard test `src/vitest-config.test.ts`); Stryker mutation testing of `src/lib/split/` (`npm run test:mutation`, not in CI; dev deps `@stryker-mutator/core` + `vitest-runner`), reports in `docs/evidence/` | [#33](https://github.com/chenx16/tipfair/issues/33) | see #33 |
| Public `/privacy` and `/terms` pages (demo app, never moves money, Google name/email for sign-in, Neon Postgres, contact email), linked from the landing page footer (`src/components/LegalPage.tsx`) | [#52](https://github.com/chenx16/tipfair/issues/52) | see #52 |
| `/deploy` skill: runs TipFair locally (dev server + throwaway `postgres:17-alpine` container on `localhost:55432`, migrate + seed, smoke check, optional demo session for a seeded user via `e2e/helpers/db-task.ts`, `/deploy stop`); never touches Vercel or Neon | [#55](https://github.com/chenx16/tipfair/issues/55) | see #55 |
| `/review-pr <n>` skill: reviews a partner's PR (ACs, diff, CI, TDD order, docs rule, AI disclosure, `security-reviewer`) and posts one C.L.E.A.R. comment after the user approves the draft; named so it does not clash with the built-in `/review` | [#57](https://github.com/chenx16/tipfair/issues/57) | see #57 |
| CI hardening: preview `VERCEL_TOKEN` only on `vercel pull`/`deploy`, actions pinned to commit SHAs, Vercel CLI 69.1.0, Claude review without git credentials and with the base-branch PRD, `npm install`/`i`/`add` ask rules; guard tests `src/ci-workflow.test.ts`, `src/claude-settings.test.ts` | [#59](https://github.com/chenx16/tipfair/issues/59) | see #59 |
| Tip history per venue: only periods with approved shares (still within the last 12), one row per venue per period with a Venue column (grouped by venue id), "No tips yet." when empty; `oldestPeriodStart` sets the query window; PRD Story 7 AC3 updated; no migration | [#70](https://github.com/chenx16/tipfair/issues/70) | see #70 |
| "Your shares" filters: From/To date, Venue (the caller's venues), Min/Max $ in a GET form; values in the URL, parsed by `parseShareFilter` (Zod, integer cents) and applied on the server by `listMyApprovedShares(filter)` through the caller's own membership; "No shares match these filters." with Clear filters; e2e `share-filters.spec.ts`; no migration | [#72](https://github.com/chenx16/tipfair/issues/72) | see #72 |
| Readable audit log: one "Change" column with `field: old → new` lines per action (shift corrections by staff name in dollars and hours, pooling rule labels, job roles, member roles), "Shift corrected · Shift on <date>" titles, names looked up in the venue only, stored JSON under "Raw data", raw fallback for unknown shapes; pure `summarizeAudit`; no migration | [#75](https://github.com/chenx16/tipfair/issues/75) | see #75 |
| "Your shares" paging: `?page=N` (Zod, 1–10000), 50 per page with a total order (date, created, id), `countMyApprovedShares` + `SharesPager` ("Showing 51–100 of 173 shares.", Newer/Older links keeping the filters, past-the-end and invalid-page messages); e2e `shares-paging.spec.ts` with new `db-task.ts create-shares`; no migration | [#74](https://github.com/chenx16/tipfair/issues/74) | see #74 |
| Idempotent shift approve: preview returns a random approval key (32 bytes, base64url, never stored by preview); approve saves it in the new unique `Shift.approvalKey` (migration `shift_approval_key`) and, under the venue lock after re-checking the role, answers a replay with "already approved" + the first shift (nothing saved) and refuses a key another venue used; S1-8 security review Low #1 | [#46](https://github.com/chenx16/tipfair/issues/46) | see #46 |
| E2E tests for each main workflow: create a venue, member STAFF ↔ MANAGER, each pooling rule's split, supervisors kept out, leftover cent, set-aside, tip history, readable audit log, venue isolation, own shares only, wrong-email invite, sign out (`venue-setup`, `member-roles`, `pooling-splits`, `history-audit-isolation` specs + `auth.spec.ts`); helpers `createVenue`/`previewShift` and `db-task add-member`; workflow table and data rules in `docs/claude/testing.md` | [#78](https://github.com/chenx16/tipfair/issues/78) | see #78 |
| Security scanning in CI: CodeQL (`codeql.yml`, reusable, `security-extended`) as stage 5c with a gate that fails on security-severity ≥ 7.0 (`.github/scripts/codeql-gate.sh`), dependency review on PRs (5d, high), weekly CodeQL + `npm audit`, `.github/dependabot.yml` (npm + GitHub Actions, monthly, at most 2 open, grouped, 7-day cooldown, `next-auth` ignored); guard tests keep the CodeQL config from ignoring `src/` or excluding a query without a reason, and `.github/CODEOWNERS` covers `.github/` (security review Lows 1–2); deploys wait for CodeQL and dependency review (the dependency graph was turned on during #82); the action pin test covers every workflow file | [#81](https://github.com/chenx16/tipfair/issues/81) | see #81 |
| Preview URL on every PR: one PR comment (hidden marker `<!-- tipfair-preview -->`) with the preview URL, commit and time, updated in place on each push ("building…" with the old URL marked outdated; failed or skipped with no URL), by `.github/scripts/preview-comment.sh` in the new `preview-building` and `preview-comment` jobs (only they and `ai-review` have `pull-requests: write`, no Vercel token); same-repo PRs only; races closed (result waits for building, per-PR concurrency group, head re-checked before writing, no "building" over the same commit, duplicates deleted); README "Previews" note; the Vercel Preview `DATABASE_URL` was checked on Dec 13, 2026 and uses a separate Neon branch, not production (closes that follow-up) | [#82](https://github.com/chenx16/tipfair/issues/82) | see #82 |
| Venue and member management: owner renames and deletes a venue (type the name; soft delete `Venue.archivedAt`), removes a member (soft, `Membership.removedAt`; rejoins by invite) and revokes a pending invite, all audited and readable in the audit log; `requireRole`, dashboard, member list and roster skip removed/archived rows; migration `venue_member_archive`; "My dashboard" link in the site header; e2e `venue-management.spec.ts` | — | this PR |
| Sign out in the site header next to "My dashboard" on every page for a signed-in user (none when signed out), removed from the dashboard page; `HeaderSignOut` in a `<Suspense>` in the root layout, `getSignedInUser()` (user or null, no redirect; `requireUser()` uses it), `SignOutButton variant="header"`; e2e in `auth.spec.ts`; no migration | [#105](https://github.com/chenx16/tipfair/issues/105) | this PR |

## Next — Sprint 2 (Qiong builds, Xinlai reviews), Wed Dec 2 → Sun Dec 13 (deadline Tue Dec 15)

Sprint 1 is done: see the retro in [`sprints/sprint-1/retrospective.md`](sprints/sprint-1/retrospective.md).
**Start with [`sprints/sprint-2/planning.md`](sprints/sprint-2/planning.md)** (meeting notes, backlog, getting started,
worktrees, Definition of Done); standups go in the Teams chat, with copies in [`sprints/sprint-2/standups.md`](sprints/sprint-2/standups.md).
The Sprint 2 retrospective draft is in [`sprints/sprint-2/retrospective.md`](sprints/sprint-2/retrospective.md).

- S2-1 to S2-7: [#26](https://github.com/chenx16/tipfair/issues/26), [#27](https://github.com/chenx16/tipfair/issues/27), [#28](https://github.com/chenx16/tipfair/issues/28), [#29](https://github.com/chenx16/tipfair/issues/29), [#30](https://github.com/chenx16/tipfair/issues/30),
  [#31](https://github.com/chenx16/tipfair/issues/31), [#32](https://github.com/chenx16/tipfair/issues/32)
- Left over from the #46 list (approve is now idempotent, see Done): the members and shift pages
  should show the same "Not allowed" page to STAFF; add `signIn` tests for a missing `account` and
  `email_verified: 1` (non-boolean)

Shared:

- S2-8 Raise test coverage to 70%+ — [#33](https://github.com/chenx16/tipfair/issues/33) (done; see Done)
- S2-9 Final deliverables (README, blog, video, reflections, showcase) — [#34](https://github.com/chenx16/tipfair/issues/34)

## Known follow-ups

- **UI theme:** `src/app/globals.css` holds the design tokens and an unlayered stylesheet that styles the
  existing markup (cards, form controls, buttons keyed off the old utility classes, tables); the site header
  is in `src/app/layout.tsx`. Change the look there, not per component, and keep roles/labels unchanged (tests use them).
  Follow-up (PR #101 review): button variants are picked by matching utility classes (`[class~="bg-zinc-900"]`
  etc.); give the components semantic classes (`btn-primary`, `btn-approve`, …) so a class change can't silently restyle them.

- **Docs rule (from S1-9):** any PR that changes the stack, conventions, data model or security rules
  updates CLAUDE.md (or `docs/claude/*.md`) and this file in the same PR.
- Check that `.env.example` lists `AUTH_SECRET`, `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` (names only).
  Claude does not open `.env*` files, so this was not checked in S1-2.
- Google sign-in does not work on Vercel **previews**: each deploy gets a new URL, and Google OAuth takes no
  wildcard redirect URIs. Test sign-in on production or localhost (the PR's preview comment says so, #82).
- `/deploy` (v1) needs Docker Desktop running. Under Node 26 (`.nvmrc` pins 24) it worked; `npm ci` warns that
  Prisma/esbuild install scripts are not covered by `allowScripts`, but the generated client was still created.
- `/add-feature` and `/create-pr` are v2.2: they merge a PR only when the user explicitly asked for it in
  that session (see their CHANGELOGs).

- Vercel Hobby limits CLI uploads to 5000 files a day (`api-upload-free`). Both deploys use
  `vercel deploy --prebuilt --archive=tgz`, so each deploy uploads one archive (guarded in
  `src/ci-workflow.test.ts`). If a deploy still fails with that error, it clears after 24 hours.
- #82 follow-up (pre-existing, from the PR security review): in `deploy-preview`, `vercel build` runs the PR's
  code in the same job as the later `vercel deploy` step that gets `VERCEL_TOKEN`, so PR code could tamper
  with the runner and capture it. Build in a separate job (upload `.vercel/output`) to close it.
- #81 follow-ups (repo owner, needs admin): the dependency graph is on (Dependency review passes, and the preview
  waits for it again since #82). Check that Dependabot alerts and security updates are on too; make sure CodeQL
  "default setup" is off (it conflicts with `codeql.yml`); optionally make `CodeQL` and `Dependency review`
  required checks, and require code-owner review on `main` (`.github/CODEOWNERS` only requests reviewers until then). Check that the first Dependabot PR's CodeQL upload works (Dependabot runs get a
  restricted token). The `next-auth` ignore rule may also hold back its Dependabot security PRs; the
  weekly `npm audit` still reports them.
- #59 follow-ups: `persist-credentials: false` on the other jobs' checkouts; the production `vercel build`
  step still gets `VERCEL_TOKEN` (only reviewed `main` code runs there). Pinned action SHAs need bumping
  (Dependabot for `github-actions` could do it). The Claude review hardening (#59) shows only on the first
  PR after it merges, because the review job is skipped while the workflow differs from `main`.

- **S1-7 follow-ups:**
  - Signed-in pages log `Route "...": Next.js encountered the unstable value crypto.getRandomValues() while
    prerendering` (dev and `next start`), already on `/dashboard` before S1-7. Pages render fine. Likely Auth.js
    or the pg SCRAM handshake running in the Cache Components runtime prefetch; try `await connection()` in
    `requireUser()` before `auth()`.
  - Invites cannot be revoked yet, one email can have several live invite links, and the pending-invites list
    refreshes only on reload (no `refresh()` after `createInvite`) (security review Low #3).
  - Remaining S1-7 security review Lows (PR #47 comment): validate the bound `token` / `membershipId` server-action
    args with Zod schemas instead of bare regexes (Low #2); write `AuditLog` rows for invite creation and
    acceptance (Low #4). Low #1 (unverified Google emails) is fixed in #49; Low #5 (`e2e/helpers/db-task.ts`
    refuses a non-localhost `DATABASE_URL`) is fixed in #74.
  - `toFieldErrors` lives in `shift-preview-schema.ts`; move it to a shared validation module once S1-8 lands
    (not moved in S1-7 to avoid conflicts with the parallel S1-8 branch).
  - `prisma/seed.ts` still has its own copy of the default job roles; it could use
    `src/server/venues/default-venue-setup.ts`.
  - Workflow change (`ci.yml` e2e job: Postgres service, migrate + seed, generated `AUTH_SECRET`) needs a human
    review: workflow PRs skip the Claude review.
- S1-8 follow-ups: "Totals by role" now always shows one STAFF row (group by StaffRole name instead,
  e.g. with S2-1); the shift date defaults to today in UTC (venue time zones are not modelled); the
  e2e check that CSV export neutralises formula names (`=Bob`) went away with the public page, and
  `split-csv.test.ts` still covers it (now including tab/CR). Approve still saves directly as APPROVED
  (no DRAFT rows), but a replayed approve no longer saves a duplicate shift: fixed in
  [#46](https://github.com/chenx16/tipfair/issues/46) with an approval key.

- S2-1 follow-ups: `Shift.ruleType` now records the rule (#29); shifts approved before it have none,
  so their breakdown says the weight was not recorded (no backfill). Job roles cannot be deleted yet. `DEFAULT_POOLING_RULE`
  (`src/lib/split/pooling-rule.ts`) duplicates `DEFAULT_POOLING_RULE_TYPE` (`default-venue-setup.ts`).
  PR #54 security review: fixed the Medium's stale-preview part (approve refuses if the rule changed
  since the preview), Low 1 (refused settings callers get a message, not an error page) and Low 3
  (venue row lock + read inside the transaction). The Medium's storage part is done in #29
  (`Shift.ruleType`). Still open: Low 2 (validate the bound `staffRoleId` with a Zod schema; do it
  together with S1-7 Low #2).

- S2-3 follow-ups: shares approved before the `share_leftover_cents` migration show 0 leftover cents
  (the column defaults to 0; no backfill). `previewFingerprint` does not include `leftoverCents` (it is
  fully determined by the fingerprinted inputs and cents).

- S2-5 follow-ups: "today" and week/month boundaries are UTC (venue time zones are not modelled);
  the history shows only the last 12 periods.

- S2-6 follow-ups: corrections cannot add or remove staff (hours can go to 0); shifts approved before
  `Shift.ruleType` (#29) cannot be corrected; the audit page shows the newest 100 rows (no paging) and
  the raw JSON before/after; append-only is enforced by a source scan, not a database trigger. PR
  security review Low 2 (bound `shiftId`/`venueId` checked with the shared `ID` regex, not a dedicated
  Zod id schema) goes with S1-7 Low #2 and S2-1 Low 2.

- S2-7 follow-ups: one set-aside per venue; no food/drink tip categories (one pool per shift); the
  builder's sample shift is fixed ($400.00, two people per role); the existing settings form changes the
  rule type only and leaves the set-aside alone (clear it in the builder); `before.type` in the builder's
  audit row is null for a venue that never saved a rule row. PR security review: Lows 2–4 fixed
  (correction audit rows record the applied set-aside and the breakdown shows it only when it applied;
  a set-aside on a role later marked supervisor is shown as none and the builder clears it; the builder
  refuses a stale draft via `settingsVersion`); Low 1 (two-person set-aside groups can infer each
  other's share) is documented in `docs/claude/security.md`. Marking a role supervisor does not yet
  clear its set-aside automatically.

- S2-8 follow-ups (from the Stryker run, `docs/evidence/s2-8-mutation.md`): add a split test with 3+
  entries tied on remainder in reverse id order (the `compareIds` `true`/`false` mutants survive);
  remove the dead `padEnd` branch in `formatWeight` (`share-weight.ts`). Stryker's bundled `minimatch`
  has 3 moderate advisories with no fix (dev-only, not run in CI).

- #75 follow-up: shift-correction audit snapshots store the set-aside percent and cents but not its job
  role, so the audit log shows "Set-aside: none → 10% ($10.00)" without the role name.

- Privacy page (#52) promises deletion on request by email, but deleting a `User` fails while `AuditLog`, `Invite` or
  `Shift` rows reference it (no `onDelete`), and `AuditLog` is append-only. Document a procedure (e.g. anonymise
  name/email instead of deleting the row) before the first request.

- `history-audit-isolation.spec.ts` "audit log shows rule and job-role changes" is flaky (1 of 3 local runs
  failed, found in #105): it waits for `getByText("Saved")`, which also matches the earlier "Rule saved", so it
  can open the audit page before the Busser save lands. Wait for the Busser row's own "Saved" instead.

- The `.env` deny rules in `.claude/settings.json` block Claude's Read tool, but do not stop
  `cat .env` through Bash.
