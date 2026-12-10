# TipFair — P3 Issue Backlog

Each `###` section below is one GitHub Issue (title = heading, body = section).
Create them all at once with `python3 scripts/create_issues.py` (needs the GitHub CLI, `gh auth login`).

---

## Sprint 1 (Dec 9 – Dec 12) — Xinlai builds, Qiong reviews

### S1-1 Set up Neon Postgres + Prisma schema

**Owner:** Xinlai · **Reviewer:** Qiong · **Sprint:** 1

Add PostgreSQL (Neon free tier) and Prisma, with the data model for the rest of P3.

**Acceptance criteria**
- [ ] Prisma schema defines `User`, `Venue`, `Membership` (user + venue + role `OWNER|MANAGER|STAFF`), `StaffRole` (name + points), `PoolingRule`, `Shift`, `ShiftEntry`, `ShiftShare`, `AuditLog`
- [ ] All money fields are integer cents (`Int`), never `Float`/`Decimal` dollars
- [ ] First migration is committed under `prisma/migrations/`
- [ ] A seed script creates one demo venue with an owner, a manager and 3 staff
- [ ] `DATABASE_URL` is read from env only; `.env` stays git-ignored
- [ ] Database access lives only in `src/server/`

### S1-2 Auth.js Google sign-in + server-side role guard

**Owner:** Xinlai · **Reviewer:** Qiong · **Sprint:** 1

**Acceptance criteria**
- [ ] Users can sign in and out with Google (Auth.js v5, Prisma adapter)
- [ ] A `requireRole(venueId, roles[])` server helper returns the membership or throws
- [ ] Unit tests (written first): a STAFF user calling a MANAGER-only action is rejected; a user from another venue is rejected; a signed-out user is rejected
- [ ] Protected pages redirect signed-out users to sign-in
- [ ] Role checks happen on the server, not only by hiding UI

### S1-3 Deploy to Vercel (preview per PR, production on main)

**Owner:** Xinlai · **Reviewer:** Qiong · **Sprint:** 1

**Acceptance criteria**
- [ ] App is live at a public Vercel production URL
- [ ] Every PR gets a preview deploy URL
- [ ] Merging to `main` deploys to production
- [ ] Env vars (`DATABASE_URL`, `AUTH_SECRET`, Google OAuth keys) are set in Vercel, not in the repo
- [ ] Production URL is in the README

### S1-4 GitHub Actions CI/CD pipeline (8 stages)

**Owner:** Xinlai · **Reviewer:** Qiong · **Sprint:** 1

**Acceptance criteria**
- [ ] Workflow runs on every PR and on push to `main`
- [ ] Stage 1: ESLint + Prettier check
- [ ] Stage 2: `tsc --noEmit`
- [ ] Stage 3: Vitest unit + integration tests with coverage report
- [ ] Stage 4: Playwright e2e tests
- [ ] Stage 5: `npm audit --audit-level=high`
- [ ] Stage 6: AI PR review (`anthropics/claude-code-action` or `claude -p`) posts a review comment
- [ ] Stage 7: Vercel preview deploy on PR
- [ ] Stage 8: Vercel production deploy on merge to `main`
- [ ] All stages are green on `main`

### S1-5 Claude Code hooks + Gitleaks pre-commit

**Owner:** Xinlai · **Reviewer:** Qiong · **Sprint:** 1

**Acceptance criteria**
- [ ] `.claude/settings.json` has a **PostToolUse** hook on `Edit|Write` that runs Prettier (and ESLint `--fix`) on the edited file
- [ ] `.claude/settings.json` has a **PreToolUse** hook that blocks edits to protected files (`.env*`, `prisma/migrations/**`, `package-lock.json`)
- [ ] `.claude/settings.json` has a **Stop** hook that runs `npm test` and reports failures back to Claude
- [ ] Gitleaks runs as a pre-commit hook (e.g., via Husky) and a committed fake secret is blocked
- [ ] Gitleaks also runs in CI
- [ ] Screenshots or a session log showing each hook firing are saved in `docs/evidence/`

### S1-6 `/create-pr` skill + `security-reviewer` sub-agent

**Owner:** Xinlai · **Reviewer:** Qiong · **Sprint:** 1

**Acceptance criteria**
- [ ] `.claude/skills/create-pr/SKILL.md` opens a PR with linked issue, summary, test plan, a C.L.E.A.R. self-check and the AI disclosure block
- [ ] `.claude/agents/security-reviewer.md` reviews a diff for OWASP Top 10 issues (missing role checks, unvalidated input, secrets, injection) and returns findings by severity
- [ ] The agent is used on at least one real PR, and its output is pasted as a PR comment
- [ ] Session log or screenshot of each one in use is saved in `docs/evidence/`

### S1-7 Story 1 — Create venue and invite users with roles

**Owner:** Xinlai · **Reviewer:** Qiong · **Sprint:** 1

> As an owner, I want to create my venue and invite managers and staff with assigned roles, so that everyone sees only what their role allows.

**Acceptance criteria**
- [ ] A signed-in user can create a venue and becomes its OWNER
- [ ] The owner can invite someone by email with role MANAGER or STAFF (demo: invite link, no real email needed)
- [ ] Accepting an invite creates a membership with that role
- [ ] Only the OWNER can invite or change roles (server-side check, tested)
- [ ] STAFF cannot open manager or owner pages (e2e test)

### S1-8 Story 4 — Save a shift and approve its split

**Owner:** Xinlai · **Reviewer:** Qiong · **Sprint:** 1

> As a manager, I want to enter a shift's total tips and each staff member's hours, then preview the split before approving it, so that mistakes are caught before staff see them.

**Acceptance criteria**
- [ ] Manager picks staff from the venue's members instead of typing names
- [ ] Preview uses hours × role points from the venue's staff roles (rule types are added in S2-1)
- [ ] "Approve" saves the shift, entries and shares; status becomes APPROVED
- [ ] Staff see nothing for a shift until it is approved
- [ ] Only MANAGER (or OWNER) can approve; tested on the server
- [ ] e2e test: manager enters a shift, previews, approves; staff then sees their share

### S1-9 Update CLAUDE.md (OWASP Top 10, stack) and PRD

**Owner:** Xinlai · **Reviewer:** Qiong · **Sprint:** 1

**Acceptance criteria**
- [ ] CLAUDE.md has an OWASP Top 10 section mapped to TipFair (access control, injection, auth, secrets, etc.)
- [ ] CLAUDE.md is split with `@imports` (e.g., `@docs/claude/testing.md`, `@docs/claude/security.md`)
- [ ] Tech stack and project state updated (Prisma, Auth.js, Vercel now installed)
- [ ] PRD "Later Features" replaces "Plain-English rule drafting with Claude" with the template / sentence-block rule builder (Story 9)
- [ ] PRD lists all 9 user stories with acceptance criteria

---

## Sprint 2 (Dec 12 – Dec 15) — Qiong builds, Xinlai reviews

### S2-1 Story 2 — Pooling rule settings (hours / role points / mix)

**Owner:** Qiong · **Reviewer:** Xinlai · **Sprint:** 2

> As an owner, I want to set pooling rules by hours worked, by role points (e.g., server 1.0, busser 0.5), or a mix of both, so that the split matches how my venue actually works.

**Acceptance criteria**
- [ ] Owner can choose a rule type: hours only, role points only, or hours × points
- [ ] Owner can add and edit staff roles and their points (e.g., Server 1.0, Busser 0.5); S1-1 seeds the defaults
- [ ] The rule is saved per venue and used by the shift preview
- [ ] Tests (written first): each rule type produces the expected split on a sample shift, and the sum always equals the total
- [ ] Only the OWNER can change rules

### S2-2 Story 3 — Block pooling rules that pay managers or supervisors

**Owner:** Qiong · **Reviewer:** Xinlai · **Sprint:** 2

> As an owner, I want the app to block rules that would give a share to managers or supervisors, so that our pool stays within the law.

**Acceptance criteria**
- [ ] Saving a rule or shift that gives points or a share to a MANAGER/OWNER (or a role marked supervisor) is rejected on the server
- [ ] The UI shows a clear message explaining why
- [ ] Tests (written first) for the rule-save path and the shift-approve path

### S2-3 Story 5 — Show the leftover-cent rule in the breakdown

**Owner:** Qiong · **Reviewer:** Xinlai · **Sprint:** 2

> As a manager, I want every split to add up exactly to the total, with leftover cents assigned by a clear, consistent rule, so that no money is lost or created by rounding.

**Acceptance criteria**
- [ ] The preview and approved shift show which staff received a leftover cent and why
- [ ] A property-based test (fast-check) checks that shares always sum to the total for random inputs
- [ ] Same input always produces the same split (determinism test)

### S2-4 Story 6 — Staff view of their share and breakdown

**Owner:** Qiong · **Reviewer:** Xinlai · **Sprint:** 2

> As a staff member, I want to see my share for each shift and a breakdown of how it was calculated, so that I can trust the number without asking.

**Acceptance criteria**
- [ ] Staff see a list of their approved shifts with their share
- [ ] Each shift shows: total tips, their hours, their points, their weight / total weight, and their share
- [ ] Staff can only see their own shares (server check + test)

### S2-5 Story 7 — Staff tip history by week and month

**Owner:** Qiong · **Reviewer:** Xinlai · **Sprint:** 2

> As a staff member, I want to see my tip history by week and month, so that I can track my income over time.

**Acceptance criteria**
- [ ] Toggle between weekly and monthly totals
- [ ] Totals are computed in integer cents and match the sum of shifts (unit tests with week/month boundaries)
- [ ] Empty periods show $0.00

### S2-6 Story 8 — Correct an approved shift with an audit log

**Owner:** Qiong · **Reviewer:** Xinlai · **Sprint:** 2

> As a manager, I want to correct an approved shift and have the change recorded in an audit log, so that every edit is traceable.

**Acceptance criteria**
- [ ] Manager can edit an approved shift's total or hours; the split is recalculated
- [ ] Each correction writes an `AuditLog` row: who, when, before, after, reason
- [ ] The audit log is visible to OWNER and MANAGER, not STAFF
- [ ] Audit rows cannot be edited or deleted through the app

### S2-7 Story 9 — Rule builder with templates, sentence blocks and live preview

**Owner:** Qiong · **Reviewer:** Xinlai · **Sprint:** 2

> As an owner, I want to set up a pooling rule by picking a template or building it from plain-language sentence blocks (e.g., "Servers get 2× what Bussers get", "The bar keeps 10% of food tips"), and see a live preview on a sample shift, so that setup doesn't require understanding every option. Nothing is saved until I approve it.

**Acceptance criteria**
- [ ] At least 3 templates (e.g., "Split by hours", "Servers 1.0 / Bussers 0.5", "Hours × role points")
- [ ] At least 2 sentence blocks that convert to rule settings (role ratio; percentage set aside for a role)
- [ ] A live preview on a sample shift updates as blocks change
- [ ] Nothing is saved until the owner clicks Approve
- [ ] Unit tests (written first) for block → rule conversion

### S2-8 Raise test coverage to 70%+ and add bonus tests

**Owner:** Both · **Sprint:** 2

**Acceptance criteria**
- [ ] `npm run test:coverage` reports 70%+ lines
- [ ] Coverage threshold enforced in `vitest.config.ts` so CI fails below 70%
- [ ] (Bonus) Stryker mutation testing run on `src/lib/split/`, report saved in `docs/evidence/`

### S2-9 Final deliverables: README, blog, video, reflections, showcase

**Owner:** Both · **Sprint:** 2

**Acceptance criteria**
- [ ] README: what TipFair is, production URL, Mermaid architecture diagram, setup steps, how we used Claude Code
- [ ] Technical blog post published (dev.to or Medium), written by both
- [ ] 5–10 minute video: app demo + Claude Code workflow (skills, hooks, MCP, agents, worktrees, CI)
- [ ] One 500-word reflection per partner
- [ ] Sprint 2 planning, Sprint 1 and 2 retrospectives, and standups are in `docs/sprints/`
- [ ] Showcase Google Form submitted
