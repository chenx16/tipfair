# Security — OWASP Top 10 mapped to TipFair

Imported from CLAUDE.md. Apply these rules to every change; the `security-reviewer` agent
(`.claude/agents/security-reviewer.md`) checks diffs against them before each PR.

| OWASP Top 10 (2021) | What it means in TipFair | Rule |
|---|---|---|
| **A01 Broken Access Control** | A STAFF user approving a shift, a manager from venue A reading venue B, staff seeing other staff's shares | Every server action, route handler (`src/app/**/route.ts`) and data function calls `requireRole(venueId, roles[])` (`src/server/auth/require-role.ts`) first: it checks the session, validates `venueId` with Zod, checks the venue **membership** and the role (exact list, no hierarchy), and throws `NotSignedInError` / `ForbiddenError` otherwise. Per-user reads with no venue use `requireUser()`, as do the two actions whose caller has no membership yet (`createVenue`, `acceptInvite`). `src/server/server-guard.test.ts` enforces this for every server action, route handler and module that calls `getPrisma()`. Never trust a `venueId`, `userId` or role sent by the client. Hiding a button is not access control. STAFF read only their own shares. Load records scoped by venue (e.g. `where: { id, venueId }`) and reject any id from the client (shift, share, membership, `staffId` in a shift) that is not in the caller's venue (IDOR). |
| **A02 Cryptographic Failures** | Leaking session tokens or DB credentials | HTTPS only (Vercel). Invite tokens (Story 1, `src/server/invites/invite-token.ts`) come from `crypto.randomBytes(32)` (base64url); only their SHA-256 is stored (`Invite.tokenHash`). They expire after 7 days, are single-use (claimed atomically with `updateMany ... where acceptedAt: null`) and work only for a signed-in user with the invited email; the role and job role come from the stored invite, never from the URL. The link is shown to the owner once and never listed again. Session handling is left to Auth.js; never roll our own crypto or store tokens in `localStorage`. |
| **A03 Injection** | SQL injection through form fields; script injection in names | Database access only through Prisma in `src/server/` (no `$queryRawUnsafe`; `$queryRaw` only with tagged-template parameters). Validate every external input (form data, params, search params, JSON, cookies, headers) with a Zod schema at the server boundary. Rely on React escaping; no `dangerouslySetInnerHTML`. CSV export must neutralise cells starting with `=`, `+`, `-`, `@`, tab or carriage return (names come from staff profiles). |
| **A04 Insecure Design** | Rules that pay managers from the pool; rounding that loses cents | The split engine rejects MANAGER/OWNER entries (federal tip-pool rule; roster rows pass each member's real role) and keeps the sum invariant, with exact integer weights (hours and points at most 2 decimals). Business rules live on the server, not in the UI. Build Prisma data objects field by field from the parsed schema; never spread the request body (mass assignment). Cents use `.int().nonnegative()` and hours `.nonnegative()`, both with an upper bound. |
| **A05 Security Misconfiguration** | Debug output or stack traces in production; open preview deploys with prod data | Return generic error messages to the client; log details on the server. Preview deploys must not get the production database: the Vercel Preview environment needs its own Neon branch for `DATABASE_URL` (a Vercel setting, not enforced in the repo). |
| **A06 Vulnerable and Outdated Components** | A dependency with a known CVE | CI runs `npm audit --audit-level=high` and fails on high/critical. Ask before adding any dependency (Claude Code asks before `npm install`/`i`/`add`); prefer well-maintained ones. GitHub Actions are pinned to commit SHAs and the Vercel CLI to an exact version (`src/ci-workflow.test.ts` fails otherwise). |
| **A07 Identification and Authentication Failures** | Signed-out users reaching protected pages; forged sessions | Auth.js v5 with Google sign-in and database sessions (Prisma adapter; sessions live in the `Session` table and can be revoked by deleting the row). The `signIn` callback (`src/server/auth/auth-config.ts`) accepts only Google profiles with `email_verified === true`, because invite acceptance trusts the session email; any other provider is rejected (fail closed) until it gets its own check. Protected pages call `requireUser()`, which redirects signed-out users to `/`; server actions call `requireRole`, which rejects them. `AUTH_SECRET` and the Google keys are set only in env / Vercel. |
| **A08 Software and Data Integrity Failures** | Unreviewed workflow changes; editing approved shifts without trace | PRs only (no direct commits to `main`; a team rule unless branch protection is enabled); CI must pass before deploy. Approved shifts change only through the audited correction flow. Migrations are committed and applied by CI (`prisma migrate deploy`). Deploy tokens go only to the steps that call Vercel, never to steps that run the PR's code (`npm ci`, `vercel build`). The Claude review job checks out without git credentials; the action restores `CLAUDE.md`, `.claude/` and `.mcp.json` from the base branch, and the PRD comes from a base-branch checkout, so a PR cannot rewrite the rules its review follows. Workflow PRs skip the Claude review and need a careful human review. |
| **A09 Security Logging and Monitoring Failures** | A silent change to someone's pay | Every correction of an approved shift writes an `AuditLog` row (who, when, before, after, reason). Role changes (MANAGER ↔ STAFF, which decides who is in the pool) write `membership.role_changed` rows. Pooling rule and job-role changes (which decide everyone's share) write `pooling_rule.changed`, `staff_role.created` and `staff_role.updated` rows in the same transaction as the change; that transaction first locks the venue row (`lockVenueRow`) and reads the current value inside it, so concurrent saves cannot record a stale "before". Approving a shift runs in one transaction under the same venue lock (role changes take it too), reads the roster and rule inside it, and refuses if the rule or the split differs from the preview the manager checked (a fingerprint of membership, points and cents per row), so saved shares always match what was shown. `AuditLog` is append-only: the app never updates or deletes rows. Visible to OWNER and MANAGER only. Never log secrets or full session objects. |
| **A10 Server-Side Request Forgery** | Fetching a user-supplied URL from the server | The app does not fetch user-supplied URLs. If that changes, allow-list the hosts. |

## Secrets

- Secrets live only in `.env` (git-ignored; `.env.example` lists the names), in Vercel project
  settings, and in GitHub Actions secrets. Never in code, docs, tests, PR bodies or logs.
- Gitleaks runs as a git pre-commit hook (`.githooks/pre-commit`) and in CI (`secrets` job);
  deploys wait for it.
- Claude never reads or prints `.env*` files. The Read deny rule in `.claude/settings.json` does not
  cover Bash (`cat .env`), so this rule is on Claude, not on the tooling.

## Security Definition of Done

A PR is not done until:

- [ ] Every new or changed server action checks the user's role **and** venue membership on the server
      (`requireRole`), with a test for the wrong role, another venue and a signed-out user.
- [ ] Every external input is validated with Zod on the server.
- [ ] Database access stays in `src/server/` and goes through Prisma.
- [ ] No secrets committed (Gitleaks passes locally and in CI).
- [ ] `npm audit --audit-level=high` reports no high/critical issues.
- [ ] Changes to approved shifts write an `AuditLog` row.
- [ ] The `security-reviewer` agent ran on the diff (via `/create-pr`) with no Critical/High findings open.
