# Individual Reflection — Qiong Wu

**Project:** TipFair (CS6983 Project 3, Team 10) · **Role:** Sprint 1 reviewer, Sprint 2 builder
(pooling rules, staff views, corrections, rule builder, testing and security scanning)

## What I built

In Sprint 2 I built the product on top of Xinlai's foundation: pooling rule settings, the block that
keeps managers, owners and supervisors out of the tip pool, the leftover-cent breakdown, the staff
share breakdown and tip history, audited shift corrections and the rule builder. After the stories I
added share filters and paging, a readable audit log, idempotent shift approval, Playwright tests for
every main workflow, CodeQL and dependency scanning, and the PR preview comment. I also wrote the
`/deploy` and `/review-pr` skills and most of the final documentation.

## What I learned

**Money rules have to live on the server, inside one transaction.** My biggest lesson came from the
`security-reviewer` agent on my first PR (#54). It found that if the owner changed the pooling rule
after a manager's preview, approve would save shares different from the table the manager had
checked. Fixing it taught me to lock the venue row, read the roster and rule inside the transaction,
and refuse a split whose fingerprint changed. Later I made approve idempotent with an approval key.
It was the same lesson as the payout ledger in Project 2: correct money needs invariants the database
enforces, not careful UI.

**The AI is fast, but the decisions stay mine.** Claude Code stopped to ask whenever a rule was
ambiguous, for example how "role points only" should count hours. Those questions were where my
judgment mattered most. It also respected the guardrails: when the pre-commit hook blocked my first
red commit because Gitleaks was not installed, Claude left the failing tests uncommitted and waited
instead of writing the code first. I installed the tool rather than skipping the hook.

**Parallel work needs shared memory.** Six Sprint 2 stories ran at the same time in separate git
worktrees and Claude Code sessions, and they merged on the same day. That only worked because
`CLAUDE.md` and `HANDOFF.md` gave every session the same rules, and because every PR updated them.

**Green tests are not the same as a working system.** Fast-check and Stryker showed me how much
coverage numbers can hide: one surviving mutant revealed a tie-break case no test covered. And on the
last day, CI was green while the Vercel deploys failed on an upload limit, which Xinlai fixed in #97.

## Working as a pair

Working in sequence suited us. In Sprint 1 I reviewed Xinlai's foundation PRs with C.L.E.A.R.; in
Sprint 2 she reviewed every one of mine, and her comments made my features clearer and safer. When I
reviewed her final PRs with `/review-pr`, I checked each claim against GitHub instead of trusting the
text. I also learned to check a PR's state before pushing: my partner feedback commit missed a merge
by a few minutes and needed its own PR.

## What I would do differently

I would install the local tools and verify a real deploy on the first day, spread merges more evenly
through the sprint, and copy standups from Teams into the repo every day. Most of all, I would keep
treating every security finding as a design question, not just a bug to patch: on TipFair, those
findings shaped the parts of the code I am proudest of.
