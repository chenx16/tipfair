# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

TipFair is a web app that lets small restaurants and cafés split pooled tips fairly and transparently.
Owners set pooling rules, managers enter each shift's tips and hours, and staff see their own shares
with a breakdown. It records splits but never moves real money.

Product requirements and acceptance criteria: @docs/PRD.md

Next.js version rules (read before writing any Next-specific code): @AGENTS.md

Current status and what to pick up next (read at the start of every session): @docs/HANDOFF.md

Security rules (OWASP Top 10 mapped to TipFair, security Definition of Done): @docs/claude/security.md

Testing rules (TDD red → green commits, Vitest/Playwright, coverage): @docs/claude/testing.md

## Commands

```bash
npm run dev            # Next dev server on http://localhost:3000 (Turbopack)
npm run build          # production build
npm run lint           # ESLint (flat config, eslint-config-next core-web-vitals + typescript)
npm run typecheck      # next typegen (route types) + tsc --noEmit
npm test               # Vitest, single run
npm run test:watch     # Vitest watch mode
npm run test:coverage  # V8 coverage over src/** (fails below 70% lines)
npm run test:mutation  # Stryker mutation testing of src/lib/split (slow; not in CI)

npx vitest run src/path/to/file.test.tsx   # run one test file
npx vitest run -t "test name"              # run tests matching a name

npm run test:e2e       # Playwright e2e tests in e2e/ (reuses a running dev server, else starts one)
                       # signed-in specs skip unless DATABASE_URL is exported (a local DB, never Neon)
```

## Tech Stack

Installed now:
- Next.js 16 (App Router under `src/app/`) + React 19 + TypeScript (strict mode)
- Tailwind CSS v4
- Zod 4 for input validation
- **Auth.js v5** (`next-auth`, pinned to exactly `5.0.0-beta.32`: betas can break between releases) with Google sign-in, the `@auth/prisma-adapter` and **database
  sessions** (`Account`, `Session`, `VerificationToken` tables). Config: `src/server/auth/auth-config.ts`;
  instance (`auth`, `signIn`, `signOut`, `handlers`): `src/server/auth/auth.ts`; endpoints:
  `src/app/api/auth/[...nextauth]/route.ts`. Env: `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`.
- PostgreSQL on Neon (free tier) + **Prisma 7** (`prisma-client` generator → `src/server/generated/prisma`,
  `@prisma/adapter-pg` driver adapter, CLI config in `prisma.config.ts`). The app uses the pooled
  `DATABASE_URL`; migrations use `DIRECT_URL`. Seed: `npx prisma db seed`.
- Vitest 5 + React Testing Library (jsdom) for unit and integration tests; **fast-check** (dev) for
  property-based tests of the split engine (`src/lib/split/split-tips.property.test.ts`); **Stryker**
  (dev, `@stryker-mutator/core` + `vitest-runner`) for mutation testing of `src/lib/split/`
- Playwright for end-to-end tests (`playwright.config.ts`, Chromium only)
- Vercel hosting: https://tipfair-brown.vercel.app. Deploys run from GitHub Actions, not the Vercel Git
  integration: a preview deploy per PR, production on merge to `main` after `prisma migrate deploy`.

Ask before adding any other dependency.

Tooling:
- **CI** (`.github/workflows/ci.yml`, 8 stages): 1 ESLint + Prettier, 2 typecheck, 3 Vitest + coverage,
  4 Playwright e2e (with a throwaway Postgres service for signed-in tests), 5 `npm audit --audit-level=high` (5b Gitleaks secret scan,
  5c CodeQL, 5d dependency review on PRs), 6 Claude PR review
  (advisory), 7 Vercel preview deploy (PRs; 7b posts its URL on the PR), 8 Vercel production deploy (`main`). Both deploys wait for
  stages 1–5c; the preview also waits for 5d (it needs the repo's dependency graph, which is on). **Security scanning (#81):** CodeQL lives in the reusable
  `.github/workflows/codeql.yml` (`javascript-typescript`, `security-extended`, config
  `.github/codeql/codeql-config.yml`), called by `ci.yml` and also run weekly (Mon) and by hand, with a
  weekly `npm audit` job; CodeQL never fails on findings by itself, so `.github/scripts/codeql-gate.sh`
  fails the job on any result with security-severity ≥ 7.0 (tested in `src/codeql-gate.test.ts`; a
  finding is accepted only by excluding its query in the config, with a reason). The dependency review
  (`actions/dependency-review-action`) fails a PR adding a high/critical advisory. `.github/dependabot.yml`
  (guarded by `src/dependabot-config.test.ts`) opens monthly grouped PRs (at most 2 open) for npm and
  GitHub Actions and ignores `next-auth`, with a 7-day cooldown on new releases. **Preview comment (#82):** the
  `preview-building` (at run start) and `preview-comment` (after `deploy-preview`) jobs keep one PR comment,
  found by `<!-- tipfair-preview -->` and written by `.github/scripts/preview-comment.sh` (`gh api`; tested in
  `src/preview-comment.test.ts` with a fake `gh`): URL + commit + time, "building…" with the old URL marked
  outdated, failed or skipped with no URL. Races (PR security review Lows): the result job needs the building job, both
  share the per-PR concurrency group `preview-comment-<n>`, the script checks the PR head again right before
  writing, never writes "building" over the same commit's preview and deletes the bot's duplicate comments.
  Only these two jobs and `ai-review` have `pull-requests: write`;
  they never get the Vercel token. Same-repo PRs only. The same test file fails if the CodeQL config ignores
  `src/` or excludes a query without a `# reason:`; `.github/CODEOWNERS` asks both partners to review `.github/`. Hardening (#59, guarded by `src/ci-workflow.test.ts`): every remote
  action is pinned to a commit SHA with a `# vX.Y.Z` comment, the Vercel CLI to an exact version;
  `VERCEL_TOKEN` is set only on the steps that call Vercel (never on `vercel build`); the Claude review
  keeps no git credentials and reads the PRD from the base branch (`.base/docs/`).
- **Claude Code hooks** and the **Gitleaks** pre-commit hook (see Non-obvious Configuration).
- **Skills:** `/add-feature` (Explore → Plan → TDD → Commit → PR), `/create-pr` (PR with linked issue,
  test plan, C.L.E.A.R. self-check, AI disclosure), `/review-pr <n>` (review a partner's PR and post one
  C.L.E.A.R. comment after the user approves the draft; never approves, merges or runs the PR's code) and `/deploy` (run the app locally: `npm run dev` against a
  throwaway Docker Postgres on `localhost:55432`, migrated + seeded, smoke check, optional `--demo-session`;
  `/deploy stop`; never deploys to Vercel) in `.claude/skills/`. All run only on a direct user request (by instruction in the skill, not enforced by tooling).
- **Agent:** `security-reviewer` (`.claude/agents/`) reviews a diff for OWASP Top 10 issues; `/create-pr` and `/review-pr` run it.
- **MCP:** Playwright MCP server in `.mcp.json`.

Project state: PRD Features 1 and 2 are built — the split engine (`src/lib/split/`) and the manager
shift split preview, with totals by role and CSV export (`src/lib/export/`).
The database schema (`prisma/schema.prisma`: User, Venue, Membership, StaffRole, PoolingRule, Shift,
ShiftEntry, ShiftShare, AuditLog, Invite, plus the Auth.js Account, Session, VerificationToken), migrations
(`init`, `auth`, `invites`, `staff_role_supervisor`, `share_leftover_cents`, `shift_rule_type`, `rule_set_aside`), demo seed and Prisma client (`src/server/db.ts`; the app's shared client is `getPrisma()`
in `src/server/prisma.ts`) are in place. Sign-in (S1-2): the landing page `/` has "Sign in with Google";
`/dashboard` is the first protected page (your venues and roles, your approved shares, create a venue). Venues and
invites (S1-7): creating a venue makes you its OWNER with default job roles (Server 1.0, Busser 0.5) and an
HOURS_X_POINTS rule (`src/server/venues/`); `/venues/[venueId]/members` is for OWNER/MANAGER (STAFF see
"Not allowed"), where the OWNER invites by email (demo link, no email sent) and switches members between
MANAGER and STAFF (audited); `/invites/[token]` accepts an invite (`src/server/invites/`).
Shifts (S1-8): OWNER/MANAGER open `/venues/[venueId]/shifts/new`, pick STAFF members from the venue's
roster (`src/server/shifts/shift-roster.ts`; points from their StaffRole, 1.0 if none), preview
(`src/server/preview-shift-split.ts`) and approve (`src/server/shifts/approve-shift.ts`), which
recomputes the split on the server and saves Shift + ShiftEntry + ShiftShare as APPROVED. Approve runs in
one transaction under the venue row lock (`lockVenueRow`; role changes take the same lock), reads the roster
and rule inside it, and refuses if the rule or the split (`previewFingerprint` in `shift-split.ts`) differs
from what the manager previewed. Approve is idempotent (#46): preview returns a random `approvalKey`, approve
saves it in the unique `Shift.approvalKey` and answers a replay (same key, venue, date, total, staff and hours) with
"already approved" and the first shift; a key reused with anything else is refused. The key is an idempotency
token only; `requireRole` still decides who may approve. Staff see only
their own shares on approved shifts (`src/server/shifts/my-shares.ts`). The client sends only ids, a
date, the total and hours; names, points and cents are never taken from the client.
Pooling rules (S2-1): `/venues/[venueId]/settings` lets the OWNER pick the venue's rule (HOURS,
POINTS, HOURS_X_POINTS) and add/edit job roles and points (0.01–99.99, no delete); MANAGER reads it,
STAFF see "Not allowed". Every change writes an `AuditLog` row (`pooling_rule.changed`,
`staff_role.created`, `staff_role.updated`). The pure `applyPoolingRule` (`src/lib/split/pooling-rule.ts`)
maps each entry before the split engine: HOURS → 1 point each; POINTS → 1 hour for anyone with hours > 0.
Preview and approve load the rule with `loadPoolingRuleType` (`src/server/venues/pooling-rule.ts`;
no saved row = HOURS_X_POINTS).
Tip-pool block (S2-2): the OWNER can mark a job role as supervisor (`StaffRole.isSupervisor`, audited).
`isPoolEligible` (`src/lib/split/tip-pool-rule.ts`) lets only STAFF who are not supervisors into the pool:
the shift page offers only them (`listPoolStaff`), and preview/approve refuse a MANAGER, OWNER or supervisor
with `TIP_POOL_EXCLUSION_MESSAGE`. Saving a MANAGER with a job role (role change or invite) is rejected with
the same message, and the forms hide the job-role select for MANAGER.
Leftover cents (S2-3): `splitTipsDetailed` (`split-tips.ts`) marks each share's `leftoverCents` (0 or 1);
preview rows carry it, approve saves it on `ShiftShare.leftoverCents`, and the preview table and
"Your shares" show "+1¢" with the rule (`LEFTOVER_CENT_RULE`, `src/lib/split/leftover-rule.ts`).
Staff breakdown (S2-4): approve saves the rule on `Shift.ruleType` (null for older shifts). Each row of
"Your shares" opens a breakdown (total tips, your hours, points, weight / total weight, share); weights
come from the pure `shareWeights` (`src/lib/split/share-weight.ts`). `listMyApprovedShares` reads
coworkers' entries only to sum the total weight and returns just that sum.
Share filters (#72): "Your shares" has a GET filter form (`ShareFilters`): From/To date, Venue (the
caller's venues), Min/Max $. The values live in the URL (`?from=&to=&venue=&min=&max=`), are parsed by
`parseShareFilter` (`src/lib/validation/share-filter-schema.ts`, Zod, dollars → integer cents) and applied
in the query by `listMyApprovedShares(filter)`; the venue goes through the caller's own membership, so
another venue's id matches nothing. Any invalid value shows a field message and leaves the list unfiltered.
Shares paging (#74): `?page=N` (`parseSharePage`, 1–10000, invalid → page 1 + message) picks which
`SHARES_PAGE_SIZE` (50, in `share-filter-schema.ts`) shares `listMyApprovedShares(filter, page)` returns
(order: shift date, created, id, all desc, so pages never overlap); `countMyApprovedShares(filter)` feeds
`SharesPager` ("Showing 51–100 of 173 shares.", Newer/Older links keeping the filters). e2e data for it:
`db-task.ts create-shares <email> <count> <year> <baseCents>` (random year and amounts per run) and
`add-member <venueId> <email> <name> <role> <jobRole|->` (#78; workflow specs and their data rules are
listed in `docs/claude/testing.md`); `db-task.ts` refuses any `DATABASE_URL` whose host is not
`localhost`, `127.0.0.1` or `[::1]` (CI's e2e Postgres is on localhost).
Tip history (S2-5): the dashboard's "Tip history" (`TipHistory`, client toggle Weekly/Monthly) shows the
caller's approved shares totalled per venue per week (Monday start) and per month, within the last 12
periods up to today (UTC); periods with no shares are left out, and none at all shows "No tips yet." (#70). Pure `periodTotals` in `src/lib/history/tip-history.ts`;
data from `listMyTipHistory` (`src/server/shifts/tip-history.ts`, `requireUser`).
Shift corrections (S2-6): OWNER/MANAGER list approved shifts at `/venues/[venueId]/shifts` and correct one at
`.../shifts/[shiftId]/correct` (total and hours only; preview, then save with a required reason).
`recalculateShift` (`src/server/shifts/shift-correction.ts`) uses the shift's own `ruleType` and the points
saved in its entries (shifts with no saved rule are refused). `saveShiftCorrection` runs under the venue
lock, re-checks the caller's role, refuses a caller who worked the shift, a changed shift (`updatedAt`) or split (fingerprint) and writes a
`shift.corrected` `AuditLog` row (who, before, after, reason) in the same transaction. The audit log page
`/venues/[venueId]/audit` (`listAuditLog`, OWNER/MANAGER, newest 100) is read-only;
`src/server/audit/audit-append-only.test.ts` fails if app code updates or deletes `AuditLog` rows.
Readable audit rows (#75): the pure `summarizeAudit` (`src/lib/audit/audit-summary.ts`) turns each stored
before/after into a title, subject and `field: old → new` lines (Zod-checked shapes, older rows without
`setAside` / `isSupervisor` included; unknown shapes → null → raw JSON). `listAuditLog` looks up member,
job-role and shift names with `where: { id: { in }, venueId }`, so an id from another venue shows as
"removed member/role". The stored JSON stays under a "Raw data" toggle.
Set-aside and rule builder (S2-7): a venue may let one job role keep 1–50% of each shift's tips
(`PoolingRule.setAsideStaffRoleId` + `setAsidePercent`); `splitWithSetAside` (`src/lib/split/set-aside.ts`)
gives that role's members floor(total × % / 100) split by the rule and the rest to everyone else (normal split
if either side has no weight). Preview, approve (fingerprint includes it; saves `Shift.setAsidePercent` and
`ShiftEntry.inSetAside`), corrections and the staff breakdown (weights within each side) use it. The OWNER-only
builder `/venues/[venueId]/settings/builder` (`RuleBuilder`; pure `src/lib/rules/rule-builder.ts`: 4 templates,
role-ratio and set-aside sentences, a $400.00 sample preview) saves nothing until Approve (`approveRuleDraft`:
venue lock, venue-scoped job-role ids, audit rows with reason "Rule builder").
Venue and member management: the OWNER renames the venue and deletes it by typing its exact name
(`src/server/venues/manage-venue.ts`, on the settings page), removes a MANAGER/STAFF member and revokes a
pending invite (`manage-members.ts`, on the members page). All four take `requireRole(venueId, ["OWNER"])`,
run in a transaction (venue lock for venue and member changes) and write audit rows (`venue.renamed`,
`venue.deleted`, `membership.removed`, `invite.revoked`). Deleting is soft: `Venue.archivedAt`; removing is
soft: `Membership.removedAt` (migration `venue_member_archive`), because shifts, shares and the append-only
audit log point at those rows. `requireRole` only finds a membership with `removedAt: null` in a venue with
`archivedAt: null`; the dashboard, member list and shift roster skip them too; an invite to a deleted venue is
"not found"; a removed member who accepts a new invite gets their old row back. The site header has a
"My dashboard" link on every page, with Sign out next to it for a signed-in user (#105: `HeaderSignOut`
in a `<Suspense>` in `src/app/layout.tsx`, using `getSignedInUser()` from `current-user.ts`, which returns the
user or null and never redirects; `requireUser()` builds on it). A failed lookup hides the button
instead of breaking public pages (PR #106 security review Low). See @docs/HANDOFF.md for what is next.

## Architecture Decisions
- **All money is stored and computed as integer cents.** Never use floating-point dollars anywhere.
- **The split engine is a pure function** in `src/lib/split/` with no database or framework imports.
  It is the most important code in the project and must stay fully unit-tested.
- Database access happens only in `src/server/` (server actions and data functions). Components never import Prisma.
- Role-based access (OWNER, MANAGER, STAFF) is checked on the server for every action, never only in the UI:
  - `requireRole(venueId, roles)` (`src/server/auth/require-role.ts`) returns the caller's `Membership` or throws
    `NotSignedInError` / `ForbiddenError`. The role list is **exact** (OWNER does not imply MANAGER): pass
    `["OWNER", "MANAGER"]` when owners may also do it. Pure logic + tests in `role-guard.ts`.
  - `requireUser()` (`src/server/auth/current-user.ts`) is for protected pages and per-user data functions:
    returns the user or redirects to `/`.
  - Only two actions use `requireUser()` instead of `requireRole`, because the caller has no membership yet:
    `createVenue` and `acceptInvite`. Everything venue-scoped uses `requireRole` with an explicit list.
  - `src/server/server-guard.test.ts` fails if a server action, route handler or module that calls
    `getPrisma()` does not call one of them; exceptions go on its allow-list with a reason. Helpers that
    take a `Prisma.TransactionClient` (`readShiftRoster`, `readPoolingRuleType`, `lockVenueRow`) do no
    role check: the same test fails if a file imports one without calling `requireRole`/`requireUser`.
- Validate every external input with a Zod schema at the server boundary.

## Folder Structure
```
src/
  app/            # routes and pages (App Router)
  components/     # React UI components
  lib/split/      # pure tip-split engine (no I/O)
  lib/validation/ # Zod schemas
  server/         # server actions and DB access
prisma/           # schema and migrations
e2e/              # Playwright tests
docs/             # PRD, HANDOFF, sprints, evidence
docs/claude/      # CLAUDE.md imports (security, testing)
.claude/          # settings + hooks, skills, agents
.githooks/        # git pre-commit (Gitleaks)
```

## Non-obvious Configuration
- Path alias `@/*` → `src/*` is defined in both `tsconfig.json` and `vitest.config.ts` — keep them in sync.
- Next 16 APIs differ from older versions: check `node_modules/next/dist/docs/` (`01-app/`, `03-architecture/`, …)
  before writing Next-specific code. Example already in use: global route-typed helpers like `LayoutProps<"/">`
  in `src/app/layout.tsx` (no import needed).
- `next.config.ts` enables **`cacheComponents`** and **`partialPrefetching`**. Cache Components changes
  data-fetching/caching semantics (dynamic-by-default, `"use cache"`, Suspense boundaries for uncached data) —
  read the relevant docs before adding data fetching or route segment config.
- **Auth + Cache Components:** read the session only inside a `<Suspense>` boundary (see
  `src/app/dashboard/page.tsx`). `requireUser()` reads `cookies()` first and skips Auth.js when there is no
  session cookie; that makes the render request-time (Auth.js uses crypto before reading the cookie, which
  prerendering rejects) and lets CI e2e run signed-out pages without `AUTH_SECRET` or `DATABASE_URL`.
- **Auth.js is built lazily** (`NextAuth(() => buildAuthConfig(getPrisma()))`), so `next build` needs no
  auth or database env vars. Our Prisma client is generated to a custom path, so `auth-config.ts` casts it
  for `PrismaAdapter`.
- **New migrations** can be generated offline: `npx prisma migrate diff --from-schema <old schema copy>
  --to-schema prisma/schema.prisma --script > prisma/migrations/<UTC timestamp>_<name>/migration.sql`.
  `prisma.config.ts` requires `DIRECT_URL` even for this offline diff: export a local URL (never Neon).
  CI applies them to production with `prisma migrate deploy` on merge to `main`.
- **Tailwind is wired through a Turbopack loader rule** (`@tailwindcss/turbopack` on `*.css` in `next.config.ts`),
  not PostCSS — there is no `postcss.config`. Theme tokens live in `src/app/globals.css` via `@theme inline`.
- **Signed-in e2e tests** (`e2e/venue-members.spec.ts`) cannot use Google sign-in: `e2e/helpers/session.ts`
  adds an Auth.js `Session` row for a seeded user and sets the `authjs.session-token` cookie. The DB work runs
  through `tsx e2e/helpers/db-task.ts` because Playwright loads specs as CommonJS and the generated Prisma 7
  client is ESM-only. CI's e2e job runs a `postgres:17-alpine` service, `prisma migrate deploy` and the seed,
  with a per-run `AUTH_SECRET` and `AUTH_TRUST_HOST=true`. Locally: start a throwaway Postgres, export
  `DATABASE_URL`/`DIRECT_URL` (and `AUTH_SECRET`) in the shell so they win over `.env`, migrate + seed, and run
  the dev server with the same env.
- Vitest uses jsdom, `globals: true`, and loads jest-dom matchers in `vitest.setup.ts`. Only files matching
  `src/**/*.test.{ts,tsx}` are picked up, so colocate unit tests under `src/` (Playwright tests in `e2e/`
  are intentionally outside that glob).
- **Claude Code hooks** (`.claude/settings.json`, scripts in `.claude/hooks/`): after every Edit/Write,
  Prettier and `eslint --fix` run on the file and unfixable lint errors are reported back; edits to
  `.env*`, `prisma/migrations/**` and `package-lock.json` are blocked; on Stop, `npm test` runs and
  failures keep Claude working. Hooks need `jq` on the PATH. Permissions ask before `npm install *`,
  `npm i *` and `npm add *` (bare `npm install` prompts too; `npm ci` does not), guarded by
  `src/claude-settings.test.ts`.
- **Git pre-commit hook** `.githooks/pre-commit` runs Gitleaks on staged changes. `npm install` enables it
  (the `prepare` script sets `core.hooksPath`); install Gitleaks itself with `brew install gitleaks`.
  CI also runs a Gitleaks scan (`secrets` job), and deploys wait for it.

## Coding Conventions
- TypeScript strict; no `any`. Prefer explicit return types on exported functions.
- File names: `kebab-case.ts`; React components: `PascalCase.tsx`.
- Named exports only (except Next.js pages/layouts).
- Keep functions small; one responsibility per function.
- Commits follow Conventional Commits: `feat:`, `fix:`, `test:`, `refactor:`, `docs:`, `chore:`.
  During TDD, mark the phase: `test(split): ... [red]`, `feat(split): ... [green]`, `refactor(split): ... [refactor]`.

## Testing Strategy
TDD is required for business logic. Full rules: @docs/claude/testing.md

## Keeping This File Current
Any PR that changes the stack, conventions, data model or security rules must update CLAUDE.md (or the
imported `docs/claude/*.md`) **and** `docs/HANDOFF.md` in the same PR. Reviewers should reject a PR
that leaves them stale.

## Do
- Do read the relevant files and the PRD before changing code.
- Do write or update tests in the same change as the code.
- Do keep the split engine pure and deterministic (same input → same output).
- Do ask before adding a new dependency.
- Do update CLAUDE.md / `docs/claude/*.md` and `docs/HANDOFF.md` in the same PR when the stack, conventions,
  data model or security rules change.

## Don't
- Don't use floats for money.
- Don't read or print `.env` files or any secrets (see @docs/claude/security.md).
- Don't let MANAGER or OWNER roles receive a share of the tip pool (federal tip-pool rule).
- Don't edit a test to make it pass unless the test itself is wrong — explain why first.
- Don't commit directly to `main`; use a feature branch.
