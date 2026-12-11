# Sprint 1 — Retrospective

- **Dates:** Wed Dec 9 → Sat Dec 12, 2026
- **Team:** Xinlai Chen (built), Qiong Wu (reviewer)
- **Plan:** [`sprint-1-planning.md`](./sprint-1-planning.md) · next: [`sprint-2-planning.md`](./sprint-2-planning.md)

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
