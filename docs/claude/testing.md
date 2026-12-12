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

- Target **70%+ lines**. CI publishes a coverage summary on every run.
- The threshold is not enforced yet: S2-8 (#33) adds it to `vitest.config.ts` so CI fails below 70%.

## Where tests run

- Locally: `npm test` before every commit (the Claude Code Stop hook also runs it).
- CI: lint + Prettier, typecheck, Vitest with coverage, and Playwright e2e on every PR and push to `main`.

## Rules

- Don't edit a test to make it pass unless the test itself is wrong — explain why first.
- Write or update tests in the same change as the code.
