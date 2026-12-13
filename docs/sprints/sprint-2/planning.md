# Sprint 2 — Planning

- **Sprint:** Sprint 2, Wed Dec 2 → Sun Dec 13, 2026 (meetings). The Sprint 2 stories were filed as
  GitHub issues on Dec 10 (#26–#34) and built Dec 12–13, with follow-up issues #70–#81 on Dec 13.
- **Team:** Xinlai Chen (`chenx16`), Qiong Wu (`qiong-wu-2317`), Team 10
- **Final deadline (P3):** Tue Dec 15, 11:59pm
- **Meetings:** Microsoft Teams. **Standups:** posted async in the Teams chat (copies in
  [standups.md](standups.md)).
- **Previous sprint:** [Sprint 1 retrospective](../sprint-1/retrospective.md) · **Next:**
  [Sprint 2 retrospective](retrospective.md)

Meeting dates and topics come from our Teams meetings. The details below were compiled from the
sprint plan, the GitHub issues and the PRs. Each topic links to the issue where the work was tracked;
the "Results" dates are when that work merged.

---

## Meeting 1 — Sprint 1 retrospective and Sprint 2 planning

**Date:** December 2, 2026 · **Where:** Teams · **Attendees:** Xinlai Chen, Qiong Wu

### Agenda
1. Sprint 1 retrospective ([retrospective.md](../sprint-1/retrospective.md))
2. The last Sprint 1 items: the PR workflow, venues and invites, shift approval
3. Plan Sprint 2 and hand the build over to Qiong

### Topics
- **PR workflow and security review:** a `/create-pr` skill (linked issue, test plan, C.L.E.A.R.
  self-check, AI disclosure) and a `security-reviewer` sub-agent that checks each diff against our
  OWASP Top 10 mapping. Tracked as [#22](https://github.com/chenx16/tipfair/issues/22) (S1-6).
- **Venues and invites (Story 1):** creating a venue makes you its OWNER; the owner invites managers
  and staff by email (demo link) and switches roles, audited. Tracked as
  [#23](https://github.com/chenx16/tipfair/issues/23) (S1-7).
- **Save and approve a shift (Story 4):** managers pick staff from the roster, preview, and approve; the
  server recomputes the split. Tracked as [#24](https://github.com/chenx16/tipfair/issues/24) (S1-8).
- **Sprint 2 plan:** Qiong builds Stories 2, 3 and 5–9 on the Sprint 1 foundation; Xinlai reviews.
  Coverage (S2-8) and the final deliverables (S2-9) are shared.

### Decisions
| Decision | Details |
|---|---|
| Hand-over | Qiong builds with `/add-feature` and opens PRs with `/create-pr`; Xinlai leaves a C.L.E.A.R. review on every Sprint 2 PR within 24 hours (Sprint 1 action item). |
| Order | Pooling rules (S2-1) and the manager/supervisor block (S2-2) first, because rules feed the preview; then the rest. |
| Parallel work | Independent stories run in separate git worktrees, each with its own Claude Code session. |
| Cut order | If time runs short: the rule builder (S2-7), then tip history (S2-5). |

### Results
| Result | Pull request / date |
|---|---|
| `/create-pr` skill + `security-reviewer` agent | [PR #38](https://github.com/chenx16/tipfair/pull/38), [PR #40](https://github.com/chenx16/tipfair/pull/40), Dec 11 |
| Venues, invites and roles | [PR #47](https://github.com/chenx16/tipfair/pull/47), [PR #48](https://github.com/chenx16/tipfair/pull/48), Dec 11 |
| Save a shift and approve its split | [PR #45](https://github.com/chenx16/tipfair/pull/45), Dec 11 |

---

## Meeting 2 — Sprint 2 check-in: pooling rules, supervisor block, leftover cents

**Date:** December 5, 2026 · **Where:** Teams · **Attendees:** Xinlai Chen, Qiong Wu

### Topics
- **Pooling rule settings (Story 2):** the owner picks hours, role points or hours × points, and edits
  job roles and their points; every change is audited. Tracked as
  [#26](https://github.com/chenx16/tipfair/issues/26) (S2-1).
- **Block rules that pay managers or supervisors (Story 3):** job roles can be marked supervisor, and
  managers, owners and supervisors are kept out of the pool on the server with a clear message.
  Tracked as [#27](https://github.com/chenx16/tipfair/issues/27) (S2-2).
- **Leftover-cent rule (Story 5):** show who got a leftover cent and why, and prove with fast-check that
  shares always add up to the total. Tracked as [#28](https://github.com/chenx16/tipfair/issues/28) (S2-3).

### Decisions
- "Role points only" counts 1 hour for anyone who worked (hours > 0).
- The rule is read on the server when the shift is approved, never taken from the client.

### Results
| Result | Pull request / date |
|---|---|
| Pooling rule settings | [PR #54](https://github.com/chenx16/tipfair/pull/54), Dec 12 |
| Approve refuses a stale preview, under a venue lock (from the #54 security review) | [PR #62](https://github.com/chenx16/tipfair/pull/62), Dec 12 |
| Manager/owner/supervisor block | [PR #63](https://github.com/chenx16/tipfair/pull/63), Dec 12 |
| Leftover-cent rule + property tests | [PR #64](https://github.com/chenx16/tipfair/pull/64), Dec 12 |

---

## Meeting 3 — Sprint 2 check-in: staff view, history, corrections, rule builder, coverage

**Date:** December 8, 2026 · **Where:** Teams · **Attendees:** Xinlai Chen, Qiong Wu

### Topics
- **Staff share breakdown (Story 6):** total tips, hours, points, weight / total weight and share, with
  only the total weight leaving the server. [#29](https://github.com/chenx16/tipfair/issues/29) (S2-4).
- **Tip history by week and month (Story 7):** [#30](https://github.com/chenx16/tipfair/issues/30) (S2-5).
- **Correct an approved shift with an audit log (Story 8):** [#31](https://github.com/chenx16/tipfair/issues/31) (S2-6).
- **Rule builder with templates, sentence blocks and a live preview (Story 9):** deterministic, no AI,
  nothing saved before the owner approves. [#32](https://github.com/chenx16/tipfair/issues/32) (S2-7).
- **Coverage to 70%+ and bonus tests:** [#33](https://github.com/chenx16/tipfair/issues/33) (S2-8).

### Decisions
- Build S2-4 to S2-7 in parallel worktrees, one Claude Code session each.
- Nobody corrects a shift they worked on; corrections and their audit row are saved in one transaction.
- Enforce the 70% coverage threshold in CI only after the stories land; add Stryker mutation testing of
  the split engine as a bonus.

### Results
| Result | Pull request / date |
|---|---|
| Staff breakdown | [PR #65](https://github.com/chenx16/tipfair/pull/65), Dec 12 |
| Tip history | [PR #66](https://github.com/chenx16/tipfair/pull/66), Dec 12 |
| Shift corrections + audit log | [PR #67](https://github.com/chenx16/tipfair/pull/67), Dec 12 |
| Rule builder | [PR #68](https://github.com/chenx16/tipfair/pull/68), Dec 12 |
| 70% coverage threshold + Stryker (90.09% lines, 91.24% mutation score) | [PR #69](https://github.com/chenx16/tipfair/pull/69), Dec 12 |

---

## Meeting 4 — Sprint 2 check-in: polish, end-to-end tests and security scanning

**Date:** December 11, 2026 · **Where:** Teams · **Attendees:** Xinlai Chen, Qiong Wu

### Topics
- **Tip history per venue, only periods with tips:** [#70](https://github.com/chenx16/tipfair/issues/70).
- **"Your shares" filters and paging:** [#72](https://github.com/chenx16/tipfair/issues/72),
  [#74](https://github.com/chenx16/tipfair/issues/74).
- **Readable audit log:** [#75](https://github.com/chenx16/tipfair/issues/75).
- **End-to-end tests for each main workflow:** [#78](https://github.com/chenx16/tipfair/issues/78).
- **Dependency and code scanning (CodeQL, dependency review, Dependabot):**
  [#81](https://github.com/chenx16/tipfair/issues/81).

### Decisions
- Every e2e spec that changes settings or roles uses its own venue, so specs run in parallel.
- CodeQL fails CI only on security-severity ≥ 7.0; a finding is accepted only by excluding its query
  with a written reason.

### Results
| Result | Pull request / date |
|---|---|
| Tip history per venue | [PR #71](https://github.com/chenx16/tipfair/pull/71), Dec 13 |
| Share filters / paging | [PR #73](https://github.com/chenx16/tipfair/pull/73), [PR #77](https://github.com/chenx16/tipfair/pull/77), Dec 13 |
| Readable audit log | [PR #76](https://github.com/chenx16/tipfair/pull/76), Dec 13 |
| E2E tests per workflow | [PR #80](https://github.com/chenx16/tipfair/pull/80), Dec 13 |
| CodeQL, dependency review, Dependabot | [PR #83](https://github.com/chenx16/tipfair/pull/83), Dec 13 |

The Sprint 2 retrospective (Dec 13) is in [retrospective.md](retrospective.md).

---

# Sprint plan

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

Full acceptance criteria: [`issues.md`](../issues.md). Suggested order: S2-1 → S2-2 first (rules feed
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

Same as Sprint 1 ([Sprint 1 planning](../sprint-1/planning.md#definition-of-done)), plus a
partner C.L.E.A.R. review on every PR (Sprint 1 action item).

## Async Standups

Each partner posts at least 3 standups in the Teams chat, with copies in [standups.md](standups.md).

## Risks

- Seven stories by one builder: cut order if needed is S2-7, then S2-5.
- Coverage threshold may fail CI once enforced: add it late in S2-8 after the stories land.
- Workflow changes still skip the Claude review: any `ci.yml` change needs a careful human review.
