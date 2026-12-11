# Sprint 2 — Planning

- **Dates:** Sat Dec 12 → Tue Dec 15, 2026
- **Team:** Xinlai Chen, Qiong Wu (Team 10)
- **Final deadline (P3):** Tue Dec 15, 11:59pm
- **Previous sprint:** [`sprint-1-retro.md`](./sprint-1-retro.md)

## Sprint Goal

Finish the product on the Sprint 1 foundation: pooling rules (with the manager/supervisor block),
leftover-cent breakdown, staff share view and history, audited corrections and the rule builder; then
raise coverage and ship the final deliverables.

## Starting Point (end of Sprint 1)

- Production live, 8-stage CI green, seed data loadable
- Google sign-in (verified emails only), `requireRole` / `requireUser`, guard test for server modules
- Venues, invites and roles (S1-7); shift preview and approve with staff shares on `/dashboard` (S1-8)
- `.claude/` setup: `/add-feature`, `/create-pr`, `security-reviewer`, hooks, Playwright MCP

## Who Does What

**Qiong builds, Xinlai reviews.** Reviews never block merging: merge once CI is green and the AI/agent
review is posted; the partner leaves a C.L.E.A.R. review within 24 hours. Follow-up fixes go in a new PR.

## Sprint Backlog

| # | Issue | Owner | Reviewer |
|---|---|---|---|
| S2-1 | #26 Story 2 — Pooling rule settings | Qiong | Xinlai |
| S2-2 | #27 Story 3 — Block rules that pay managers/supervisors | Qiong | Xinlai |
| S2-3 | #28 Story 5 — Leftover-cent rule in the breakdown | Qiong | Xinlai |
| S2-4 | #29 Story 6 — Staff view of share and breakdown | Qiong | Xinlai |
| S2-5 | #30 Story 7 — Staff tip history by week and month | Qiong | Xinlai |
| S2-6 | #31 Story 8 — Correct an approved shift with an audit log | Qiong | Xinlai |
| S2-7 | #32 Story 9 — Rule builder with templates and live preview | Qiong | Xinlai |
| — | #46 Idempotent shift approve (no duplicate on replay) | Qiong | Xinlai |
| — | Follow-ups: same "Not allowed" page on members and shift pages; `signIn` tests for a missing `account` and `email_verified: 1` | Qiong | Xinlai |
| S2-8 | #33 Coverage to 70%+ (threshold in `vitest.config.ts`) + bonus tests | Both | — |
| S2-9 | #34 Final deliverables (README, blog, video, reflections, showcase) | Both | — |

Full acceptance criteria: [`issues.md`](./issues.md). Suggested order: S2-1 → S2-2 first (rules feed
the preview), then the rest.

## Getting Started (Qiong)

1. Follow README → "Getting started" (Node 24, npm 11.19.1, Gitleaks before `npm install`).
2. Xinlai adds Qiong's Gmail to the Google OAuth test users and shares the `.env` values privately
   (never in the repo, PRs or chat logs).
3. Read `docs/HANDOFF.md`, then build each issue with `/add-feature` and open PRs with `/create-pr`.

## Parallel Development (worktrees)

At least two Sprint 2 features run in parallel, each in its own worktree and Claude Code session:

```bash
git worktree add ../tipfair-rules   -b feat/26-pooling-rules    # S2-1, then S2-2, S2-7
git worktree add ../tipfair-history -b feat/29-staff-breakdown  # S2-4, then S2-5
```

Remove a worktree after its PR merges (`git worktree remove ../tipfair-rules`).

## Writer / Reviewer PRs

At least two PRs use the writer/reviewer pattern (a Claude session writes with TDD; a fresh session or
the `security-reviewer` agent reviews; then the human partner adds a C.L.E.A.R. review). Planned:
S2-2 (manager block) and S2-6 (audited corrections). Every PR includes the AI disclosure block.

## Definition of Done

Same as Sprint 1 ([`sprint-1-planning.md`](./sprint-1-planning.md#definition-of-done)), plus a
partner C.L.E.A.R. review on every PR (Sprint 1 action item).

## Async Standups

Each partner posts at least 3 standups in [`standups/sprint-2.md`](./standups/sprint-2.md).

## Risks

- Seven stories in three days by one builder: cut order if needed is S2-7, then S2-5.
- Coverage threshold may fail CI once enforced: add it late in S2-8 after the stories land.
- Workflow changes still skip the Claude review: any `ci.yml` change needs a careful human review.
