# S2-8 (#33) — Mutation testing of the split engine (Stryker)

Run: `npm run test:mutation` (Stryker 10.1 with the Vitest runner, `stryker.config.json`), mutating
`src/lib/split/**/*.ts` (not tests), on branch `feat/33-coverage-threshold`, Sat Dec 12, 2026. Done in
1 minute 5 seconds, 21.4 tests per mutant on average. The full HTML/JSON report is written to
`reports/mutation/` (git-ignored; rerun the script to regenerate it).

## Score

| File | Mutation score | Killed | Survived | No coverage |
|---|---|---|---|---|
| **All files** | **91.24%** | 250 | 21 | 3 |
| `leftover-rule.ts` | 100% | 1 | 0 | 0 |
| `tip-pool-rule.ts` | 100% | 9 | 0 | 0 |
| `totals-by-role.ts` | 100% | 20 | 0 | 0 |
| `set-aside.ts` | 98.41% | 62 | 1 | 0 |
| `split-tips.ts` | 90.37% | 122 | 11 | 2 |
| `pooling-rule.ts` | 88.00% | 22 | 3 | 0 |
| `share-weight.ts` | 66.67% | 14 | 6 | 1 |

## Surviving and uncovered mutants

| Where | Mutant | Verdict |
|---|---|---|
| `split-tips.ts:128–129` (5 survived, 2 no coverage) | The "leftover cents out of range" guard in `leftoverRecipients`: conditions flipped, `\|\|` → `&&`, `>` → `>=`, message emptied | **Unreachable guard.** The leftover is always between 0 and the number of entries minus one (the fast-check property "fewer leftover cents than entries" checks this), so the defensive `throw` never runs. Equivalent mutants. |
| `split-tips.ts:147` (5) | `compareIds`: `a < b` → `true` / `false` / `a <= b`, `a > b` → `a >= b` | **Partly a real gap.** `<=`/`>=` are equivalent because staff ids are unique. The `true`/`false` mutants survive because no unit test has three or more tied entries in an order where a broken comparator changes the result. Follow-up: add a tie test with 3+ equal remainders in reverse id order. |
| `split-tips.ts:105` (1) | `Math.abs(scaled - rounded) > 1e-6` → `>=` | Equivalent: no valid input lands exactly on the 1e-6 tolerance. |
| `share-weight.ts:35` (4 survived, 1 no coverage) | `fraction.length < 2 ? fraction.padEnd(2, "0") : fraction` | **Dead branch.** After removing at most two trailing zeros from 4 digits the fraction always has 2+ characters, so `padEnd` never runs. Equivalent; follow-up: simplify the code. |
| `share-weight.ts:20–21` (2) | The placeholder `staffId: ""` / `role` strings passed to `applyPoolingRule` | Equivalent: the rule ignores the id; only hours and points matter. |
| `pooling-rule.ts:17, 21, 25` (3) | Rule label/description strings emptied | Display text: the unit tests check the rule logic, not the wording (component tests check the labels they render). |
| `set-aside.ts:57` (1) | `new Array(n)` → `new Array()` | Equivalent: every index is assigned afterwards. |

## Takeaways

- No surviving mutant changes how money is split for valid input: the sum invariant, floor shares,
  leftover-cent order and set-aside are all killed by the example and fast-check tests.
- One real test gap (the 3+ way tie order in `compareIds`) and one dead branch (`share-weight.ts`)
  are listed in `docs/HANDOFF.md` as follow-ups.
