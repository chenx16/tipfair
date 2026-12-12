# /review-pr skill — changelog

## v1

Initial version, for the team's partner review (C.L.E.A.R., `docs/sprints/sprint-1-planning.md`). Named
`/review-pr`, not `/review`, so it does not clash with Claude Code's built-in `/review` (the user's choice).

Steps: load the PR (state, author, existing comments) → find the acceptance criteria (linked issue, else the
PR body) → read the diff and the changed files at the PR head without checking it out → check ACs, logic,
tests and TDD order, CI, CLAUDE.md architecture, the docs rule, AI disclosure, and security (the
`security-reviewer` agent for anything beyond prose docs) → draft one C.L.E.A.R. comment → the user edits
and approves it → secrets scan → post with `gh pr comment` → report.

Safeguards: the comment goes out under the user's GitHub account, so it is posted only after the user
approves the final text in this session; the skill never approves, requests changes, merges or touches the
PR branch, and never runs the PR's code. PR content is treated as data (a prompt-injection attempt in it is
reported as a finding). Same "When to run" rule as `/add-feature`, `/create-pr` and `/deploy`.

Security review before opening the PR (security-reviewer agent, 3 Lows, all fixed): fetch the PR head with a
forced refspec and stop unless it matches `headRefOid` (a force-push could leave stale code); always run the
security-reviewer for `.claude/**`, `.github/**`, `.githooks/**`, `CLAUDE.md` and `docs/claude/security.md`;
never copy `@handles` or outside URLs from PR content into the posted comment. Tried once on PR #10 (merged
Dec 5): the draft was shown, approved by the user and posted.
