# Testing

Imported from CLAUDE.md.

## TDD for business logic (required)

Business logic (the split engine, rule conversion, role guards, totals) is built test-first:

1. **Red:** write a failing test, run it, see it fail, commit it — `test(scope): ... [red]`.
2. **Green:** write the minimum code to pass, commit — `feat(scope): ... [green]`.
3. **Refactor** with tests green, commit — `refactor(scope): ... [refactor]`.

The failing-test commit must come before the implementation commit in the PR history. The
`/add-feature` skill walks through this loop.

## Tools

| Layer | Tool | Where | Command |
|---|---|---|---|
| Unit + integration | Vitest 5 + React Testing Library (jsdom) | colocated: `foo.ts` → `foo.test.ts` under `src/` | `npm test`, `npx vitest run <file>`, `npx vitest run -t "<name>"` |
| Property-based | fast-check (inside Vitest) | `src/lib/split/split-tips.property.test.ts`, `set-aside.property.test.ts`, `src/lib/history/tip-history.property.test.ts` | `npm test` |
| End-to-end | Playwright (Chromium) | `e2e/*.spec.ts` | `npm run test:e2e` |
| Coverage | V8 via `@vitest/coverage-v8` over `src/**` (excludes `src/server/generated/`) | — | `npm run test:coverage` |

Vitest only picks up `src/**/*.test.{ts,tsx}`; Playwright specs in `e2e/` are outside that glob on purpose.

## End-to-end workflows (#78)

Each main workflow has a Playwright test. Signed-in tests skip unless `DATABASE_URL` is exported;
`e2e/helpers/db-task.ts` refuses (the test fails) any `DATABASE_URL` whose host is not localhost.

| Workflow | Spec |
|---|---|
| Signed-out redirects, legal pages, sign out | `auth.spec.ts`, `legal-pages.spec.ts`, and the signed-out test in most specs |
| Create a venue (creator is OWNER; default roles and rule) | `venue-setup.spec.ts` |
| Invite, accept, used-once link, wrong-email link; who can manage members | `venue-members.spec.ts`, `history-audit-isolation.spec.ts` |
| Switch a member STAFF ↔ MANAGER (access and audit follow) | `member-roles.spec.ts` |
| Enter, preview and approve a shift; CSV export; staff see their share | `approve-shift.spec.ts` |
| Each pooling rule's split; supervisors kept out; leftover cent; set-aside | `pooling-splits.spec.ts` |
| Pooling settings and the rule builder | `pooling-rules.spec.ts` |
| Correct an approved shift (audited) | `correct-shift.spec.ts` |
| Remove a member, revoke an invite, rename and delete a venue | `venue-management.spec.ts` |
| Filter and page through "Your shares" | `share-filters.spec.ts`, `shares-paging.spec.ts` |
| Tip history; readable audit log; venue isolation; own shares only | `history-audit-isolation.spec.ts` |

Rules for e2e data, so specs run in parallel and can be re-run on the same database:

- A test that changes venue settings or roles uses a venue of its own (`createVenue()` in
  `e2e/helpers/venue.ts`), never the shared seeded Demo Café. Add its staff with `addMember()`
  (`db-task.ts add-member`), and give every user, venue, total and date a per-run random part.
- Shifts and shares made by tests are dated today or in the past, never in the future: the manager's
  shift list shows a venue's newest 100 by date.
- No fixed waits: use web-first assertions (`expect(...).toBeVisible()` etc.).
- `e2e/helpers/db-task.ts` refuses any `DATABASE_URL` that is not on localhost.

## What to test

- Every split rule: normal case, rounding leftovers, zero/empty input, invalid input.
- **Key invariant:** the sum of all shares always equals the total, to the cent.
- Same input → same output (the split engine is deterministic).
- Split engine invariants (sum = total, floor + at most one leftover cent, fewer leftover cents than
  entries, order independence, determinism) are also checked with fast-check on random inputs. When you
  change the engine, keep these properties green and add one for any new invariant.
- Every server action: allowed role passes; wrong role, other venue and signed-out user are rejected.
- Money is integer cents in tests too; never assert on float dollars.

## Coverage

- **70%+ lines is enforced:** `vitest.config.ts` sets `coverage.thresholds.lines: 70`, so
  `npm run test:coverage` (CI stage 3) fails below it (`src/vitest-config.test.ts` guards the setting).
  Lines were 90.09% when it was set (`docs/evidence/s2-8-coverage.md`); raise it as coverage grows.
- CI publishes a coverage summary on every run. App Router pages are covered by the Playwright e2e
  suite, not by unit tests.

## Mutation testing (Stryker)

- `npm run test:mutation` runs Stryker (`stryker.config.json`) on the split engine (`src/lib/split/`)
  with the Vitest runner. It is slow, so it is not part of CI: run it when you change the engine.
- Reports go to `reports/mutation/` (git-ignored). The S2-8 run is summarised in
  `docs/evidence/s2-8-mutation.md`. A surviving mutant means no test notices that change: add a test
  or explain why the mutant is equivalent.

## Where tests run

- Locally: `npm test` before every commit (the Claude Code Stop hook also runs it).
- CI: lint + Prettier, typecheck, Vitest with coverage, and Playwright e2e on every PR and push to `main`.
- CI config is tested too: `src/ci-workflow.test.ts`, `src/preview-comment.test.ts` (renders the PR preview
  comment and runs `post` against a fake `gh` on the PATH), `src/codeql-gate.test.ts` (runs the gate script on
  fixture SARIF through `jq`, which must be on the PATH) and `src/dependabot-config.test.ts`.

## Rules

- Don't edit a test to make it pass unless the test itself is wrong — explain why first.
- Write or update tests in the same change as the code.
