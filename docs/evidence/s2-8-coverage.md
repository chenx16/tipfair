# S2-8 (#33) — Test coverage

Run: `npm run test:coverage` (Vitest 5, V8 coverage over `src/**`, excluding the generated Prisma
client) on branch `feat/33-coverage-threshold`, Sat Dec 12, 2026. 786 tests passed.

## Totals

| Metric | Coverage |
|---|---|
| **Lines** | **90.09%** (1091 / 1211) |
| Statements | 90.32% (1241 / 1374) |
| Functions | 90.33% |
| Branches | 84.36% |

AC1 (70%+ lines) holds. AC2: `vitest.config.ts` now sets `coverage.thresholds.lines: 70`, so
`npm run test:coverage` (CI stage 3) fails below it. Checked locally with the threshold set to 99%:
the run exited 1 with `ERROR: Coverage for lines (90.09%) does not meet global threshold (99%)`.

## By area (lines)

| Area | Lines |
|---|---|
| `src/lib/split` (split engine, set-aside, tip-pool rule) | 99.0% (96 / 97) |
| `src/lib/rules`, `src/lib/history`, `src/lib/money`, `src/lib/validation`, `src/lib/export` | 100% |
| `src/server/shifts` (preview, approve, corrections, shares, history) | 100% (207 / 207) |
| `src/server/venues` | 98.5% (197 / 200) |
| `src/server/invites`, `src/server/audit`, `src/server/config` | 100% |
| `src/server/auth` | 91.9% (34 / 37) |
| `src/components` | 0–100% per file; most at 100% |
| `src/app` (App Router pages and layout) | 4.9% (5 / 103) |

## What is not covered, and why

- **App Router pages** (`src/app/**/page.tsx`, `layout.tsx`, the Auth.js route): async server
  components that read the session inside `<Suspense>`. Unit tests do not render them; the
  Playwright e2e suite (`e2e/`, 18 tests in CI with a Postgres service) covers them end to end.
- `src/server/prisma.ts` (the shared client factory) and two small client forms
  (`AcceptInviteForm`, `CreateVenueForm`) are also exercised only by e2e.
