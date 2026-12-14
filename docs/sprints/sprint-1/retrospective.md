# Sprint 1 — Retrospective

- **Sprint:** Sprint 1, Sun Nov 22 → Wed Dec 2, 2026
- **Participants:** Xinlai Chen (`chenx16`, built), Qiong Wu (`qiong-wu-2317`, reviewer)
- **Format:** Retrospective meeting on Teams on Dec 2, 2026, held together with Sprint 2 planning
  ([meeting notes](../sprint-2/planning.md#meeting-1--sprint-1-retrospective-and-sprint-2-planning)).
  During the sprint we posted standups in the Teams chat and met on Nov 22, Nov 25 and Nov 28.
- The "Delivered" table and the lessons below were completed on Dec 12, after the Sprint 1 backlog
  (filed as GitHub issues on Dec 10) merged on Dec 10–11.
- **Plan:** [planning.md](planning.md) · next: [Sprint 2 planning](../sprint-2/planning.md)

## Delivered

| # | Item | Issue | PR |
|---|---|---|---|
| S1-1 | Neon Postgres + Prisma schema | #17 | #35 |
| S1-2 | Auth.js Google sign-in + `requireRole` / `requireUser` guards | #18 | #43, #44 |
| S1-3 | Vercel deploy; `prisma migrate deploy` before production | #19 | #39, #41 |
| S1-4 | GitHub Actions CI/CD (8 stages) | #20 | #36 |
| S1-5 | Claude Code hooks + Gitleaks pre-commit and CI scan | #21 | #37 |
| S1-6 | `/create-pr` skill + `security-reviewer` agent | #22 | #38, #40 |
| S1-7 | Story 1 — create venue, invite users with roles | #23 | #47, #48 |
| S1-8 | Story 4 — save a shift and approve its split | #24 | #45 |
| S1-9 | CLAUDE.md split (OWASP security + testing), stack, PRD | #25 | #42 |
| — | Reject Google sign-ins with an unverified email | #49 | #50 |

All nine planned items shipped; nothing was cut to Sprint 2.

## What went well

- **8-stage CI with production deploys:** lint, typecheck, Vitest + coverage, Playwright e2e (with a
  Postgres service), audit, Gitleaks, Claude review, Vercel preview/production. Production is live.
- **TDD on every feature:** each feature PR has a `[red]` test commit before its `[green]` commit.
- **The `security-reviewer` agent caught real problems:** the Vercel token exposed to install scripts,
  a password in an evidence log, and unverified Google emails being trusted for invites (fixed in #50).
- **Parallel worktrees:** S1-7 and S1-8 were built at the same time in separate worktrees and sessions.
- **Skills improved from real use:** `/add-feature` and `/create-pr` went to v2 / v2.2 after problems
  seen in actual PRs.

## What didn't go well

- The lockfile was missing Linux-only packages (older npm), so the first CI run failed.
- Node 23 locally vs Node 24 in CI; fixed with `.nvmrc` and README prerequisites.
- The Claude PR review skips any PR that changes `ci.yml`, so workflow changes got no AI review.
- PRs were merged without a partner review.
- Qiong had no Sprint 1 commits or reviews on GitHub.
- Secrets were pasted into the Claude chat during setup.

## Action items

| Action | Owner | When |
|---|---|---|
| Review PRs #35–#50 with C.L.E.A.R. (priority: #36 and #47, which changed `ci.yml`) | Qiong | Sprint 2, by Dec 13 |
| Rotate the Claude OAuth token and the Vercel token (update GitHub secrets) | Xinlai | Dec 12 |
| Leave a C.L.E.A.R. review on every Sprint 2 PR | Partner (Xinlai) | Within 24 h of each PR |

## Partner feedback

**Qiong → Xinlai**

- *What went well:* Xinlai did a great job setting up the project and building its foundation, just
  as she did in Project 2. In this sprint she set up the database, Google sign-in with the role guard,
  the Vercel deploys, the 8-stage CI/CD pipeline, the Claude Code hooks, and the `/create-pr` skill with
  the `security-reviewer` agent. Everything the rest of the project builds on came from her work. She
  also completed every issue we planned for Sprint 1, and nothing had to move to Sprint 2. I reviewed
  her PRs: a few had problems that needed a follow-up, such as trusting Google sign-ins with an
  unverified email (fixed in #50) and the lockfile and Node version mismatch that broke the first CI
  run. Most of them were very well done, with clear tests written first and clear PR descriptions.
- *Looking ahead:* In the next sprint our roles switch: I build the remaining stories, and Xinlai
  reviews and checks my work. Because she built the foundation, she knows the codebase and its rules
  best, so I hope she can point out where my code could be simpler, safer or better tested, and help
  me improve as the sprint goes on.

**Xinlai → Qiong**

- *What went well:* Qiong's C.L.E.A.R. reviews on the Sprint 1 PRs were thorough, especially on the
  CI pipeline (#36) and venues and invites (#47). Picking up the foundation from `HANDOFF.md` and
  the sprint docs worked without needing a long handover call.
- *Looking ahead:* Keep the same review depth in Sprint 2 when the roles switch, and keep posting
  findings as follow-up issues so nothing gets lost.
