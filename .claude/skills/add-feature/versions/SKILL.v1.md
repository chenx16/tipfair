---
name: add-feature
description: Add a new TipFair feature from a GitHub issue using the team's Explore → Plan → TDD (red-green-refactor) → Commit → PR workflow. Use when asked to add, build, or implement a feature or GitHub issue in TipFair.
argument-hint: "<issue number, e.g. 12>  or  <short feature description>"
disable-model-invocation: true
---

# /add-feature (v1)

Input: **$ARGUMENTS**

Every TipFair feature goes through one GitHub issue, one branch, and one PR. Follow the phases below in order. Do not skip a phase.

## Phase 0 — Issue & branch

1. Run `git status`. If the working tree is not clean, stop and tell me.
2. Find the issue:
   - If the input is a number, run `gh issue view <number>` and read its title, description and acceptance criteria.
   - If the input is a description, stop and propose a GitHub issue (title + numbered acceptance criteria). After I approve, create it with `gh issue create` and use its number.
3. `git checkout main && git pull`
4. Create a branch: `feat/<issue-number>-<short-kebab-name>` (e.g. `feat/12-tip-history`).

## Phase 1 — Explore

Use Glob, Grep and Read (not Bash `find`/`grep`) to understand the code this feature touches.

- Find related files in `src/` and their existing tests (`src/**/*.test.ts(x)`).
- Check recent commits on `main` (`git log --oneline -15`) so you do not redo existing work.
- Report back in this format, then continue:

```
Explore summary
- Issue: #<n> <title>
- Files involved: ...
- Existing tests: ...
- Patterns to follow: ...
- Open questions: ...
```

## Phase 2 — Plan

Write a plan and **wait for my approval before writing any code.**

The plan must include:
- Acceptance criteria, numbered (AC1, AC2, ...), taken from the issue. Each one must be testable.
- For each AC: the test file and test name(s) you will write.
- Files you will create or change.
- Anything out of scope.

## Phase 3 — TDD loop (repeat for each acceptance criterion)

**Red**
1. Write the test(s) for this AC only.
2. Run `npm test`. Confirm the new test FAILS for the expected reason (not a syntax/import error).
3. Commit: `test(<area>): <AC description> (red) #<issue>`

**Green**
4. Write the minimum code to make the test pass.
5. Run `npm test`. All tests must pass.
6. Commit: `feat(<area>): <AC description> (green) #<issue>`

**Refactor** (only if there is something to clean up)
7. Improve names/structure without changing behavior. Run `npm test` again.
8. Commit: `refactor(<area>): <what changed> #<issue>`

## Phase 4 — Verify

1. Run `npm run lint`, `npm run typecheck`, and `npm test`. Fix anything that fails.
2. Print a summary:

```
Feature: #<n> <title>
Branch: ...
ACs covered: AC1 ✅ AC2 ✅ ...
Commits: (output of git log --oneline main..HEAD)
Follow-ups: ...
```

## Phase 5 — PR (only after I say yes)

Ask me whether to push and open a PR. Do not push on your own.
If I say yes, push the branch and run `gh pr create` with this body:

```
Closes #<n>

## What changed
<1–3 bullet summary>

## Acceptance criteria
- [x] AC1 ...
- [x] AC2 ...

## Tests
<test files added/changed>

## AI disclosure
- AI-generated: ~<estimate>%
- Tool: Claude Code (/add-feature skill)
- Human review: <to be filled by me>
```

Do not merge the PR. I review and merge it myself.

## Constraints

- Never write implementation code before its failing test is committed.
- Never edit or delete an existing test just to make it pass. If a test seems wrong, stop and ask.
- Never read or edit `.env*` files or commit secrets.
- Never force-push or rewrite history on `main`.
- Keep commits small: one AC per red/green pair.
- Follow the stack and conventions in CLAUDE.md (Next.js App Router, TypeScript, Zod for validation, Vitest for tests).
