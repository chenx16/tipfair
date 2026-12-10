# Sprint 1 — Planning

- **Dates:** Wed Dec 9 → Sat Dec 12, 2026
- **Team:** Xinlai Chen, Qiong Wu (Team 10)
- **Final deadline (P3):** Tue Dec 15, 11:59pm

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

- **Sprint 1 (Dec 9–12): Xinlai builds** the foundation (DB, auth, deploy, CI/CD, hooks, security,
  Claude Code setup) and the first two stories. Qiong reviews PRs and posts standups.
- **Sprint 2 (Dec 12–15): Qiong builds** the remaining stories on top of that foundation.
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

Full acceptance criteria for each issue: [`issues.md`](./issues.md).

## Handoff to Sprint 2 (by Sat Dec 12)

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

Each partner posts at least 3 standups this sprint, including the reviewing partner (Dec 9, Dec 10, Dec 11 or 12) in
`docs/sprints/standups/sprint-1.md` (and/or Slack), using:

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
