# TipFair

[![CI](https://github.com/chenx16/tipfair/actions/workflows/ci.yml/badge.svg)](https://github.com/chenx16/tipfair/actions/workflows/ci.yml)

TipFair lets small restaurants and cafés split pooled tips **fairly and transparently**. Owners set
the pooling rules, managers enter each shift's tips and hours, and staff see their own share with a
breakdown of how it was calculated. TipFair records splits only: it **never moves real money**.

## Links

- [Production app](https://tipfair-brown.vercel.app)
- [Product requirements (PRD)](docs/PRD.md) and [issue backlog](docs/sprints/issues.md)
- [Current status and hand-off notes](docs/HANDOFF.md)
- [CLAUDE.md](CLAUDE.md) with its imports: [security rules (OWASP Top 10)](docs/claude/security.md)
  and [testing rules](docs/claude/testing.md)
- [Demo video](https://drive.google.com/file/d/1Zl_VbDs9iuHe2MkEZz65F8x5BXyUaGLI/view?usp=sharing) · [Technical blog post (dev.to)](https://dev.to/qiong_wu_2317/splitting-tips-to-the-cent-what-two-developers-learned-building-tipfair-with-claude-code-1l83)
- Reflections: [Xinlai Chen](docs/reflections/xinlai-chen.md) · [Qiong Wu](docs/reflections/qiong-wu.md)
- [LinkedIn post](https://lnkd.in/p/gCTfHFvj) (social media post for the project and video)
- [Presentation slides](https://docs.google.com/presentation/d/1OCoueYRaIFNHH9gRxOe9k0dffCqsywdl/edit)
- Thumbnail: ![TipFair thumbnail](docs/thumbnail/tipfair-thumbnail.png)

Sign-in uses Google. A new user creates a venue from `/dashboard` and becomes its Owner; Manager
and Staff access comes from an invite link.

## Project evidence

| Requirement | Where to find the evidence |
|---|---|
| Architecture (Next.js, PostgreSQL, Auth.js, Vercel) | [Architecture](#architecture), [tech stack](#tech-stack) |
| CLAUDE.md and memory | [CLAUDE.md and memory](#claudemd-and-memory) |
| Custom skills (4, two iterated to v2) | [Skills](#custom-skills) |
| Hooks (PreToolUse, PostToolUse, Stop) | [Hooks](#hooks) |
| MCP server (Playwright) | [MCP](#mcp-server) |
| Agents (`security-reviewer` sub-agent) | [Agents](#agents) |
| Parallel development (worktrees) | [Parallel development](#parallel-development) |
| Writer/reviewer, C.L.E.A.R., AI disclosure | [Writer/reviewer pattern](#writerreviewer-pattern-and-clear) |
| TDD, unit/integration/E2E tests, 70%+ coverage | [Testing and TDD](#testing-and-tdd) |
| CI/CD pipeline | [CI/CD](#cicd) |
| Security gates | [Security](#security) |
| Agile process | [Sprints and collaboration](#sprints-and-collaboration) |

## Features

- **Owner:** create a venue (default job roles Server 1.0 and Busser 0.5), invite managers and
  staff by email (demo link, no email sent), switch members between Manager and Staff, pick the
  pooling rule (hours, role points, or hours × points), edit job roles, mark supervisors, and build
  a rule from templates and plain-language sentences with a live preview; rename or delete the venue
  (type its name to confirm), remove a member and revoke a pending invite (all audited).
- **Manager:** enter a shift's total tips and each staff member's hours, preview the split (totals
  by role, CSV export), approve it, and correct an approved shift with a required reason. Every
  correction and rule change goes to a read-only audit log.
- **Staff:** see only their own approved shares, each with a breakdown (total tips, hours, points,
  weight / total weight, share), filter and page through them, and view tip history by week or
  month.

The split engine is a pure function in `src/lib/split/`. All money is integer cents; shares always
add up to the total, and leftover cents go to the largest remainders (ties by staff id), marked
"+1¢" in the UI. Managers, owners and supervisors are kept out of the tip pool (federal tip-pool
rule) on the server.

The UI is one light theme (navy, amber, teal) with a site header on every page (My dashboard, Sign
out) and works on phones: layouts reflow and wide tables scroll inside their card. Screenshots:
[`docs/evidence/ui/`](docs/evidence/ui/).

## Tech stack

| Area | Technology |
|---|---|
| App | Next.js 16 (App Router, server actions, Cache Components), React 19, TypeScript (strict) |
| Styling | Tailwind CSS v4 |
| Database | PostgreSQL on Neon, Prisma 7 (`@prisma/adapter-pg`) |
| Authentication | Auth.js v5 with Google sign-in, Prisma adapter, database sessions |
| Validation | Zod 4 at every server boundary |
| Testing | Vitest 5 + React Testing Library, fast-check (property tests), Stryker (mutation), Playwright |
| Hosting and CI | Vercel (preview per PR, production on `main`), GitHub Actions |

## Architecture

```mermaid
flowchart LR
    Browser["Browser"]
    subgraph Vercel["Vercel"]
        Pages["Next.js App Router<br/>pages + server actions"]
        Guards["requireRole / requireUser<br/>Zod validation"]
        Engine["Split engine<br/>src/lib/split (pure)"]
        Auth["Auth.js v5<br/>/api/auth"]
    end
    Google["Google OAuth"]
    Neon[("Neon PostgreSQL")]

    Browser -->|"HTTPS"| Pages
    Browser -->|"Sign in"| Auth
    Auth <-->|"OAuth"| Google
    Pages --> Guards
    Guards --> Engine
    Guards -->|"Prisma, transactions<br/>under a venue row lock"| Neon
    Auth -->|"Sessions, accounts"| Neon
```

- Database access happens only in `src/server/`; components never import Prisma.
- Every server action checks the caller's role and venue membership with `requireRole(venueId, roles)`.
  `src/server/server-guard.test.ts` fails the build if a server action or database module skips it.
- Approving a shift recomputes the split on the server inside one transaction, refuses a split that
  changed since the preview, and is idempotent (approval key).
- Data model: `prisma/schema.prisma` (User, Venue, Membership, StaffRole, PoolingRule, Shift,
  ShiftEntry, ShiftShare, AuditLog, Invite, plus the Auth.js tables).

## Getting started

### Prerequisites (in this order)

1. **Node 24**: run `nvm use` in the repo root (version comes from `.nvmrc`).
2. **npm 11.19.1**: `npm install -g npm@11.19.1`. Older npm versions drop the Linux-only packages
   from `package-lock.json`, which breaks CI.
3. **Gitleaks**: `brew install gitleaks` **before** `npm install`. `npm install` enables the
   pre-commit hook, and the hook refuses every commit if Gitleaks is missing.
4. `npm install`

### Local setup

1. Copy `.env.example` to `.env` and fill in `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`,
   `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` (ask the team privately). Never commit `.env`. Google
   sign-in on localhost needs `http://localhost:3000/api/auth/callback/google` in the OAuth
   client's authorized redirect URIs.
2. Apply migrations and seed: `npx prisma migrate deploy` and `npx prisma db seed`
3. Start the dev server: `npm run dev` → http://localhost:3000

Or, in Claude Code, run `/deploy`: it starts a throwaway Postgres in Docker on `localhost:55432`,
migrates and seeds it, starts the dev server and runs a smoke check, without touching Neon.

### Previews

Every PR from a branch in this repo gets a Vercel preview. One "Preview" comment on
the PR shows its URL, the commit it was built from and the time, and is updated on each push
("building…" while CI runs, with the previous URL marked outdated). Fork and Dependabot PRs get
no preview (CI gives them no secrets); their checks do not fail because of it. Google sign-in
works on production and localhost only, not on previews.

### Commands

```bash
npm run dev            # dev server on http://localhost:3000
npm run lint           # ESLint
npm run typecheck      # route types + tsc --noEmit
npm test               # Vitest, single run
npm run test:coverage  # coverage, fails below 70% lines
npm run test:e2e       # Playwright (signed-in specs need a local DATABASE_URL, never Neon)
npm run test:mutation  # Stryker on the split engine (slow, not in CI)
npm run build          # production build
```

## How we used Claude Code

### CLAUDE.md and memory

- [CLAUDE.md](CLAUDE.md) is the project's shared context: commands, stack, architecture decisions
  (integer cents, pure split engine, server-side role checks), folder structure, non-obvious
  configuration, coding conventions and the testing strategy.
- It is modular through `@imports`: [docs/PRD.md](docs/PRD.md), [AGENTS.md](AGENTS.md) (Next 16
  rules), [docs/HANDOFF.md](docs/HANDOFF.md), [docs/claude/security.md](docs/claude/security.md)
  and [docs/claude/testing.md](docs/claude/testing.md). The split into security and testing files
  happened in [PR #42](https://github.com/chenx16/tipfair/pull/42).
- **Evolution:** CLAUDE.md has 40+ commits, from the first `/init` draft through every feature
  (`git log --follow CLAUDE.md`). A project rule makes any PR that changes the stack, conventions,
  data model or security rules update CLAUDE.md and HANDOFF.md in the same PR.
- **Memory across sessions:** [docs/HANDOFF.md](docs/HANDOFF.md) is read at the start of every
  session (imported by CLAUDE.md) and records what is done, what is next and open follow-ups, so a
  new Claude Code session (or partner) picks up where the last one stopped.

### Custom skills

Four skills in [`.claude/skills/`](.claude/skills/), each with a CHANGELOG:

| Skill | What it does | Versions |
|---|---|---|
| [`/add-feature`](.claude/skills/add-feature/SKILL.md) | Issue → Explore → Plan → TDD (red/green/refactor commits) → PR | v1 → v2 → v2.2 ([changelog](.claude/skills/add-feature/CHANGELOG.md), [v1 kept](.claude/skills/add-feature/versions/SKILL.v1.md)) |
| [`/create-pr`](.claude/skills/create-pr/SKILL.md) | PR with linked issue, test plan, C.L.E.A.R. self-check, AI disclosure; runs `security-reviewer` | v1 → v2 → v2.2 ([changelog](.claude/skills/create-pr/CHANGELOG.md)) |
| [`/review-pr`](.claude/skills/review-pr/SKILL.md) | Reviews a partner's PR and posts one C.L.E.A.R. comment after the user approves the draft | v1 ([changelog](.claude/skills/review-pr/CHANGELOG.md)) |
| [`/deploy`](.claude/skills/deploy/SKILL.md) | Runs TipFair locally against a throwaway Docker Postgres, with a smoke check | v1 ([changelog](.claude/skills/deploy/CHANGELOG.md)) |

**Iteration from real use:** `/add-feature` v2 fixed problems seen when running v1 on issue #7
([PR #10](https://github.com/chenx16/tipfair/pull/10)); `/create-pr` v2 came from the reviews on
[PR #38](https://github.com/chenx16/tipfair/pull/38); v2.1/v2.2 added a "run only on a direct user
request" safeguard after a security-review finding on
[PR #40](https://github.com/chenx16/tipfair/pull/40).

**Team usage:** both partners built features with `/add-feature` and reviewed each other with
`/review-pr` (e.g. C.L.E.A.R. comments on PRs [#45](https://github.com/chenx16/tipfair/pull/45),
[#47](https://github.com/chenx16/tipfair/pull/47), [#54](https://github.com/chenx16/tipfair/pull/54),
[#63](https://github.com/chenx16/tipfair/pull/63)). Session logs:
[S2-1 `/add-feature` session](docs/evidence/s2-1-pooling-rule-settings-hours-role-points-mix.txt),
[S1-6 session](docs/evidence/s1-6-session.txt).

### Hooks

Configured in [`.claude/settings.json`](.claude/settings.json), scripts in
[`.claude/hooks/`](.claude/hooks/):

| Hook | Script | Purpose |
|---|---|---|
| PreToolUse (Edit/Write) | [`protect-files.sh`](.claude/hooks/protect-files.sh) | Blocks edits to `.env*`, `prisma/migrations/**` and `package-lock.json` |
| PostToolUse (Edit/Write) | [`format-lint.sh`](.claude/hooks/format-lint.sh) | Prettier + `eslint --fix` on every edited file; reports unfixable lint errors |
| Stop (quality gate) | [`run-tests.sh`](.claude/hooks/run-tests.sh) | Runs `npm test`; failures keep Claude working |
| PreToolUse (agent-scoped) | [`reviewer-readonly-bash.sh`](.claude/hooks/reviewer-readonly-bash.sh) | Keeps the `security-reviewer` agent's Bash read-only |

Permissions in the same file ask before `git push`, `npm install` and migrations, and deny reading
`.env`. Each hook was exercised with real input:
[hook evidence](docs/evidence/s1-5-hooks.txt) ([PR #37](https://github.com/chenx16/tipfair/pull/37)).

### MCP server

The Playwright MCP server is shared in [`.mcp.json`](.mcp.json). Claude Code used it to drive the
running app in a browser and check pages by hand: [S1-7 MCP session](docs/evidence/s1-7-mcp-session.txt)
(venues and invites, [PR #48](https://github.com/chenx16/tipfair/pull/48)).

### Agents

[`security-reviewer`](.claude/agents/security-reviewer.md) is a custom sub-agent that reviews a
branch or PR diff against the OWASP Top 10 rules in `docs/claude/security.md` and reports findings
by severity. `/create-pr` and `/review-pr` run it, and its reports are posted on PRs (e.g.
[#45](https://github.com/chenx16/tipfair/pull/45), [#47](https://github.com/chenx16/tipfair/pull/47)).
Many fixes came from its findings (see "security review" notes in [HANDOFF.md](docs/HANDOFF.md)).
It went from v1 to v2 (read-only Bash hook, PR text treated as data):
[changelog](.claude/agent-versions/security-reviewer/CHANGELOG.md),
[first use](docs/evidence/s1-6-create-pr-security-agent.txt).

### Parallel development

Sprint 2 features were built in parallel, each in its own git worktree under `.claude/worktrees/`
and its own Claude Code session (plan: [sprint 2 planning](docs/sprints/sprint-2/planning.md)).
For example, `feat/27-block-supervisor-pay`, `feat/28-leftover-cent-breakdown`,
`feat/29-staff-share-breakdown`, `feat/30-tip-history`, `feat/31-correct-shift-audit` and
`feat/32-rule-builder` were open at the same time and merged on Dec 12 as PRs
[#63](https://github.com/chenx16/tipfair/pull/63) to
[#68](https://github.com/chenx16/tipfair/pull/68). The branches stay visible in `git branch -a`.

### Writer/reviewer pattern and C.L.E.A.R.

Each feature PR has a writer and at least two reviewers:

1. **Writer:** a Claude Code session builds the feature with `/add-feature` (TDD) and opens the PR
   with `/create-pr`, which runs the `security-reviewer` agent first.
2. **AI reviewer:** the Claude PR review job in CI (`anthropics/claude-code-action`) reviews the
   diff against CLAUDE.md and the PRD.
3. **Human reviewer:** the partner reviews with `/review-pr` and posts a C.L.E.A.R. comment
   (Context, Logic, Evidence, Architecture, Risk).

Examples: [PR #45](https://github.com/chenx16/tipfair/pull/45),
[#47](https://github.com/chenx16/tipfair/pull/47), [#54](https://github.com/chenx16/tipfair/pull/54)
and [#63](https://github.com/chenx16/tipfair/pull/63). Every PR body ends with an **AI disclosure**
block: % AI-generated, tool used, and the human review applied.

### Testing and TDD

- **TDD:** business logic is built red → green → refactor, with the failing test committed first
  (`test(scope): ... [red]` / `(red)`, then `feat(scope): ... [green]`). The history has 140+ red
  commits across features, e.g. the split engine
  ([PR #2](https://github.com/chenx16/tipfair/pull/2)), the rule builder
  ([PR #68](https://github.com/chenx16/tipfair/pull/68)), share filters
  ([PR #73](https://github.com/chenx16/tipfair/pull/73)) and idempotent approve
  ([PR #79](https://github.com/chenx16/tipfair/pull/79)). Try `git log --oneline | grep -E "red"`.
- **Unit and integration:** Vitest + React Testing Library, colocated under `src/`; property-based
  tests with fast-check for the split engine's invariants (sum equals total, determinism, order
  independence).
- **E2E:** Playwright specs in [`e2e/`](e2e/) cover each main workflow (create a venue, invites,
  roles, each pooling rule, approve and correct shifts, filters, history, audit log, venue
  isolation); see the table in [testing.md](docs/claude/testing.md#end-to-end-workflows-78).
- **Coverage:** 90.09% lines ([report](docs/evidence/s2-8-coverage.md)); CI fails below 70%.
- **Mutation testing:** Stryker on the split engine ([report](docs/evidence/s2-8-mutation.md)).

## CI/CD

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every PR and push to `main`:

```mermaid
flowchart LR
    PR["PR / push"] --> Lint["1 ESLint + Prettier"]
    PR --> Type["2 Typecheck"]
    PR --> Unit["3 Vitest + coverage"]
    PR --> E2E["4 Playwright e2e<br/>(Postgres service)"]
    PR --> Sec["5 npm audit · 5b Gitleaks<br/>5c CodeQL · 5d dependency review"]
    PR --> Review["6 Claude PR review"]
    Lint & Type & Unit & E2E & Sec --> Preview["7 Vercel preview (PR)"]
    Lint & Type & Unit & E2E & Sec --> Prod["8 prisma migrate deploy<br/>+ Vercel production (main)"]
```

| Stage | Job |
|---|---|
| 1 | ESLint + Prettier |
| 2 | Type checking (`tsc --noEmit`) |
| 3 | Unit and integration tests with coverage (70% threshold) |
| 4 | Playwright E2E against a throwaway Postgres |
| 5 | `npm audit --audit-level=high`; 5b Gitleaks; 5c CodeQL; 5d dependency review |
| 6 | AI PR review with `anthropics/claude-code-action` (advisory) |
| 7 | Vercel preview deploy for each PR |
| 8 | Vercel production deploy on merge to `main`, after `prisma migrate deploy` |

Actions are pinned to commit SHAs and the deploy token goes only to the steps that call Vercel
(guard test `src/ci-workflow.test.ts`). Dependabot opens grouped update PRs.

## Security

Security gates in place:

| Gate | How |
|---|---|
| Pre-commit secrets detection | Gitleaks [pre-commit hook](.githooks/pre-commit), plus a Gitleaks job in CI |
| Dependency scanning | `npm audit` in CI (and weekly), dependency review on PRs, Dependabot |
| SAST | CodeQL (`security-extended`); a gate fails CI on security-severity ≥ 7.0 |
| Security sub-agent | `security-reviewer` runs on every PR via `/create-pr` |
| AI review | Claude PR review in CI, with rules loaded from the base branch |
| Security Definition of Done | Checklist in [security.md](docs/claude/security.md#security-definition-of-done) and the PRD |
| OWASP Top 10 | Each category mapped to TipFair rules in [security.md](docs/claude/security.md), imported by CLAUDE.md |

Secrets live only in `.env` (git-ignored), Vercel and GitHub secrets; never in the repo.

## Sprints and collaboration

- [Issue backlog](docs/sprints/issues.md) and [GitHub issues](https://github.com/chenx16/tipfair/issues)
- [Sprint 1 planning and meeting notes](docs/sprints/sprint-1/planning.md),
  [standups](docs/sprints/sprint-1/standups.md) and [retrospective](docs/sprints/sprint-1/retrospective.md)
- [Sprint 2 planning and meeting notes](docs/sprints/sprint-2/planning.md),
  [standups](docs/sprints/sprint-2/standups.md) and [retrospective](docs/sprints/sprint-2/retrospective.md)

Workflow: one branch (or worktree) per issue, e.g. `feat/18-auth-roles`; never commit to `main`.
Build with `/add-feature`, open PRs with `/create-pr`, review with `/review-pr`. PRs that change
`.github/workflows/ci.yml` skip the Claude review (the action only runs when the workflow matches
`main`), so they need a careful human review.

## Known limitations

- Venue time zones are not modelled: shift dates and history periods use UTC.
- Job roles cannot be deleted. Deleting a venue and removing a member are soft (`archivedAt` /
  `removedAt`), because approved shifts and the append-only audit log point at those rows.
- Corrections change total and hours only (no adding or removing staff).
- The full list of follow-ups is in [HANDOFF.md](docs/HANDOFF.md#known-follow-ups).

## Repository layout

```text
src/app/          routes and pages (App Router)
src/components/   React UI components
src/lib/split/    pure tip-split engine (no I/O)
src/lib/          validation, history, audit, rules, export (pure)
src/server/       server actions and database access (Prisma)
prisma/           schema, migrations, seed
e2e/              Playwright tests
docs/             PRD, HANDOFF, sprints, evidence
.claude/          settings and hooks, skills, agents
.github/          CI, CodeQL, Dependabot
.githooks/        Gitleaks pre-commit hook
```
