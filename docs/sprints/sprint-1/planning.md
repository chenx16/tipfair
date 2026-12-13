# Sprint 1 — Planning

- **Sprint:** Sprint 1, Sun Nov 22 → Wed Dec 2, 2026 (meetings). The Sprint 1 backlog was filed as
  GitHub issues on Dec 10 (#17–#25) and built Dec 10–11.
- **Team:** Xinlai Chen (`chenx16`), Qiong Wu (`qiong-wu-2317`), Team 10
- **Final deadline (P3):** Tue Dec 15, 11:59pm
- **Meetings:** Microsoft Teams. **Standups:** posted async in the Teams chat (copies in
  [standups.md](standups.md)).
- **Next:** [Sprint 1 retrospective](retrospective.md) · [Sprint 2 planning](../sprint-2/planning.md)

Meeting dates and topics come from our Teams meetings. The details below were compiled from the
sprint plan, the GitHub issues and the PRs. Each topic links to the issue where the work was later
tracked; the "Results" dates are when that work merged.

---

## Meeting 1 — Project kickoff and Sprint 1 planning

**Date:** November 22, 2026 · **Where:** Teams · **Attendees:** Xinlai Chen, Qiong Wu

### Agenda
1. Agree on the Project 3 product and its rules
2. Agree on the tech stack and the Claude Code workflow
3. Decide who builds and who reviews in each sprint
4. Set the sprint timeline

### Discussion
- **Product.** TipFair: small restaurants and cafés split pooled tips fairly and transparently. Owners
  set the pooling rules, managers enter each shift's tips and hours, staff see their own share with a
  breakdown. It records splits only and never moves real money ([PRD](../../PRD.md)).
- **Rules that shape the code.** All money in integer cents; the split engine is a pure function;
  leftover cents go to the largest remainders with ties by staff id; managers and owners never share in
  the pool (federal tip-pool rule).
- **Stack.** Next.js 16 (App Router), React 19, TypeScript strict, Tailwind v4, Zod at every server
  boundary, Vitest for unit tests. Database, sign-in and hosting were to follow in Sprint 1:
  PostgreSQL on Neon with Prisma, Auth.js with Google, Vercel.
- **Claude Code workflow.** `CLAUDE.md` (from `/init`) imports the PRD and the Next.js rules; business
  logic is built test-first with `[red]` / `[green]` / `[refactor]` commits.

### Decisions
| Decision | Details |
|---|---|
| Work in sequence, not in parallel | Sprint 1: Xinlai builds the foundation and Qiong reviews. Sprint 2: Qiong builds the remaining stories and Xinlai reviews. Both share the final deliverables. |
| Reviews never block merging | Merge once CI is green and the AI/agent review is posted; the partner leaves a C.L.E.A.R. review within 24 hours. |
| TDD for business logic | The failing-test commit comes before the implementation commit in every PR. |
| Start from the split engine | Build and test the pure split engine and the manager preview first; everything else builds on it. |

### Results
| Result | When |
|---|---|
| Split engine (hours × points, leftover cents, zero cases, manager exclusion) built red → green → refactor, plus the shift preview page and the first `CLAUDE.md` | Nov 22 (commits on `main`) |

### Action items
| Owner | Task |
|---|---|
| Xinlai | Scaffold the app, write `CLAUDE.md`, build the split engine test-first |
| Qiong | Read the PRD and the split rules; prepare to review the Sprint 1 PRs |
| Both | Post standups in the Teams chat |

---

## Meeting 2 — Sprint 1 check-in: preview extras, database and sign-in

**Date:** November 25, 2026 · **Where:** Teams · **Attendees:** Xinlai Chen, Qiong Wu

### Topics
- **Shift preview extras:** per-role totals under the preview and CSV export of the split, with CSV
  cells guarded against formula injection (a name like `=Bob`). Tracked as
  [#7](https://github.com/chenx16/tipfair/issues/7) and [#8](https://github.com/chenx16/tipfair/issues/8).
- **Database:** Neon Postgres with Prisma and the data model (User, Venue, Membership, StaffRole,
  PoolingRule, Shift, ShiftEntry, ShiftShare, AuditLog). Tracked as
  [#17](https://github.com/chenx16/tipfair/issues/17) (S1-1).
- **Sign-in and roles:** Auth.js with Google and a server-side role guard
  (`requireRole(venueId, roles)`), so access is never checked only in the UI. Tracked as
  [#18](https://github.com/chenx16/tipfair/issues/18) (S1-2).

### Decisions
- Build the preview extras with the `/add-feature` skill and use the Playwright MCP server to check the
  CSV download in a real browser.
- Role lists are exact (OWNER does not imply MANAGER); every venue-scoped action calls `requireRole`.

### Results
| Result | Pull request / date |
|---|---|
| Per-role totals and CSV export | [#7](https://github.com/chenx16/tipfair/issues/7), [#8](https://github.com/chenx16/tipfair/issues/8), Dec 5 |
| Neon Postgres + Prisma schema | [PR #35](https://github.com/chenx16/tipfair/pull/35), Dec 11 |
| Google sign-in + role guard | [PR #43](https://github.com/chenx16/tipfair/pull/43), [PR #44](https://github.com/chenx16/tipfair/pull/44), Dec 11 |

---

## Meeting 3 — Sprint 1 check-in: deploy, CI/CD and hooks

**Date:** November 28, 2026 · **Where:** Teams · **Attendees:** Xinlai Chen, Qiong Wu

### Topics
- **Deploy:** Vercel with a preview per PR and production on merge to `main`, with
  `prisma migrate deploy` before the production deploy. Tracked as
  [#19](https://github.com/chenx16/tipfair/issues/19) (S1-3).
- **CI/CD:** an 8-stage GitHub Actions pipeline (lint, typecheck, Vitest + coverage, Playwright,
  security, Claude review, preview, production). Tracked as
  [#20](https://github.com/chenx16/tipfair/issues/20) (S1-4).
- **Guardrails:** Claude Code hooks (format/lint after edits, block edits to `.env*`, migrations and the
  lockfile, run tests on Stop) and a Gitleaks pre-commit hook. Tracked as
  [#21](https://github.com/chenx16/tipfair/issues/21) (S1-5).

### Decisions
- Deploys run from GitHub Actions, not the Vercel Git integration, so they wait for every CI stage.
- Secrets live only in `.env` (git-ignored), Vercel and GitHub secrets.
- Rules that must never break go into hooks and tests, not only into `CLAUDE.md` prose.

### Results
| Result | Pull request / date |
|---|---|
| CI/CD pipeline (8 stages) | [PR #36](https://github.com/chenx16/tipfair/pull/36), Dec 11 |
| Hooks + Gitleaks | [PR #37](https://github.com/chenx16/tipfair/pull/37), Dec 11 |
| Vercel deploy, `prisma migrate deploy` before production | [#19](https://github.com/chenx16/tipfair/issues/19), [PR #41](https://github.com/chenx16/tipfair/pull/41), Dec 11 |

The Sprint 1 retrospective and Sprint 2 planning meeting (Dec 2) is recorded in
[Sprint 2 planning](../sprint-2/planning.md#meeting-1--sprint-1-retrospective-and-sprint-2-planning) and
[retrospective.md](retrospective.md).

---

# Sprint plan

## Sprint Goal

Turn the local split preview into a deployed, multi-user app: real database, sign-in with roles,
venues and invites, saved and approved shifts, plus the full CI/CD pipeline, hooks, security gates
and Claude Code setup that the rest of the project builds on.

## Starting Point (end of HW4/HW5)

- Split engine (`src/lib/split/`) built with TDD, rounding invariant tested
- Manager shift preview at `/shifts/preview` with per-role totals (#7) and CSV export (#8)
- 1 skill (`/add-feature`, v1 → v2), Playwright MCP in `.mcp.json`, 1 Playwright e2e test
- No database, auth, deploy, CI, hooks or agents yet

## Who Does What

We work **in sequence, not in parallel**, so neither partner blocks the other:

- **Sprint 1: Xinlai builds** the foundation (DB, auth, deploy, CI/CD, hooks, security,
  Claude Code setup) and the first two stories. Qiong reviews PRs and posts standups.
- **Sprint 2: Qiong builds** the remaining stories on top of that foundation.
  Xinlai reviews PRs and posts standups.
- Both share the final deliverables (README, blog, video, reflections).

**Reviews never block merging.** The author can merge once CI is green and the AI/agent review is
posted; the partner leaves a C.L.E.A.R. review within 24 hours (before or after merge). Follow-up fixes
go in a new PR.

## Sprint Backlog

| # | Issue | Owner | Reviewer |
|---|---|---|---|
| S1-1 | Set up Neon Postgres + Prisma schema | Xinlai | Qiong |
| S1-2 | Auth.js Google sign-in + server-side role guard | Xinlai | Qiong |
| S1-3 | Deploy to Vercel (preview per PR, production on main) | Xinlai | Qiong |
| S1-4 | GitHub Actions CI/CD pipeline (8 stages) | Xinlai | Qiong |
| S1-5 | Claude Code hooks + Gitleaks pre-commit | Xinlai | Qiong |
| S1-6 | `/create-pr` skill + `security-reviewer` sub-agent | Xinlai | Qiong |
| S1-7 | Story 1 — Create venue and invite users with roles | Xinlai | Qiong |
| S1-8 | Story 4 — Save a shift and approve its split | Xinlai | Qiong |
| S1-9 | Update CLAUDE.md (OWASP Top 10, stack) and PRD | Xinlai | Qiong |

Full acceptance criteria for each issue: [`issues.md`](../issues.md).

## Handoff to Sprint 2

Before Qiong starts, `main` must have:

- [ ] Production URL live, CI green, seed data loadable (`npx prisma db seed`)
- [ ] `requireRole()` helper and the venue/membership model in place, so new stories only add pages and actions
- [ ] `.claude/` setup (skills, hooks, agent, MCP) working, so Qiong uses the same workflow
- [ ] A short "how to run locally" section in the README (env vars to ask Xinlai for)

## Parallel Development (worktrees)

Within the sprint, Xinlai runs two features in parallel in separate worktrees, each with its own
Claude Code session:

```bash
git worktree add ../tipfair-auth -b feat/auth-roles   # S1-2, then S1-7
git worktree add ../tipfair-ci   -b ci/pipeline       # S1-4, S1-5
```

Qiong does the same in Sprint 2 (e.g., `feat/pooling-rules` and `feat/staff-history`).
Remove a worktree after its PR merges (`git worktree remove ../tipfair-auth`).

## Writer / Reviewer PRs

At least two PRs per sprint use the writer/reviewer pattern:

- **Writer:** a Claude Code session implements the issue (TDD, red → green commits).
- **Reviewer:** a fresh Claude Code session (or the `security-reviewer` agent) reviews the diff and
  posts a C.L.E.A.R. review comment; then the human partner adds their own C.L.E.A.R. review.

Planned for Sprint 1: S1-2 (auth) and S1-7 (venue + invites).

Every PR description includes AI disclosure:

```
AI disclosure
- % AI-generated: ~XX%
- Tool: Claude Code (model, skills/agents used)
- Human review: <who reviewed, what was checked or changed>
```

## Definition of Done

- [ ] Acceptance criteria in the issue are met and covered by tests
- [ ] Business logic built TDD-style (failing test committed before implementation)
- [ ] `npm run lint`, `npm run typecheck`, `npm test` and e2e pass in CI
- [ ] Preview deploy works
- [ ] PR reviewed by the partner with C.L.E.A.R.; AI disclosure filled in
- [ ] **Security:** every server action checks role and venue membership; all input validated with Zod
      on the server; no secrets committed (Gitleaks passes); `npm audit` has no high/critical issues

## Async Standups

Each partner posts at least 3 standups this sprint, including the reviewing partner, in the Teams
chat, with copies in [standups.md](standups.md), using:

```
### <Date> — <Name>
- Yesterday:
- Today:
- Blockers:
```

## Risks

- Very short sprint (3–4 days) with one builder; if it slips, Sprint 2 starts late. Cut order if needed: S1-8 moves to Sprint 2.
- Contribution balance is graded from commits and PR reviews: Qiong's Sprint 1 reviews and Sprint 2 commits need to be visible on GitHub.
- AI PR review in CI needs an Anthropic API key or Claude Code OAuth token — confirm what we can use.
- Neon / Vercel / Google OAuth setup needs secrets in Vercel and GitHub, never in the repo.
