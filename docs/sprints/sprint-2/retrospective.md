# Sprint 2 — Retrospective

- **Sprint:** Sprint 2, Wed Dec 2 → Sun Dec 13, 2026 (final deadline Tue Dec 15)
- **Participants:** Qiong Wu (`qiong-wu-2317`, built), Xinlai Chen (`chenx16`, reviewer)
- **Format:** Retrospective meeting on Teams on Dec 13, 2026, which also covered wrapping up: the
  docs, the demo and the video. During the sprint we posted standups in the Teams chat and met on
  Dec 2, Dec 5, Dec 8 and Dec 11 ([meeting notes](planning.md)).
- **Status:** final. Compiled from the Sprint 2 issues, PRs, reviews and `docs/HANDOFF.md`, and
  confirmed by both partners (partner feedback below).
- **Previous:** [Sprint 1 retrospective](../sprint-1/retrospective.md)

## Delivered

| # | Item | Issue | PR |
|---|---|---|---|
| S2-1 | Story 2 — Pooling rule settings (hours / role points / mix) | #26 | #54 |
| — | Approve refuses a stale preview, runs under a venue lock (from the #54 security review) | #61 | #62 |
| S2-2 | Story 3 — Block pool shares for managers, owners and supervisors | #27 | #63 |
| S2-3 | Story 5 — Leftover-cent rule in the breakdown, fast-check property tests | #28 | #64 |
| S2-4 | Story 6 — Staff view of their share and breakdown | #29 | #65 |
| S2-5 | Story 7 — Staff tip history by week and month | #30 | #66 |
| S2-6 | Story 8 — Correct an approved shift with an audit log | #31 | #67 |
| S2-7 | Story 9 — Rule builder with templates, sentence blocks and live preview | #32 | #68 |
| S2-8 | 70% coverage threshold in CI (90.09% lines) + Stryker mutation testing (91.24%) | #33 | #69 |
| — | `/deploy` and `/review-pr` skills; CI hardening | #55, #57, #59 | #56, #58, #60 |
| — | Tip history per venue; share filters; share paging; readable audit log | #70, #72, #74, #75 | #71, #73, #77, #76 |
| — | Idempotent shift approve (approval key) | #46 | #79 |
| — | E2E tests for each main workflow | #78 | #80 |
| — | CodeQL, dependency review, Dependabot | #81 | #83 |
| — | Preview URL on every PR | #82 | #90 |
| — | UI design system (header, cards, styled forms and tables, phone layout); Sign out in the header | #105 | #101, #106 |
| — | Venue and member management: rename/delete venue, remove member, revoke invite (audited) | — | #104 |
| S2-9 | Final deliverables: README, [blog post](https://dev.to/qiong_wu_2317/splitting-tips-to-the-cent-what-two-developers-learned-building-tipfair-with-claude-code-1l83), [demo video](https://drive.google.com/file/d/1Zl_VbDs9iuHe2MkEZz65F8x5BXyUaGLI/view?usp=sharing), reflections, thumbnail, showcase form; Social media post: https://lnkd.in/p/gCTfHFvj | #34 | #93, #95, #96, #99, #102, #103, #107 |

All seven planned stories shipped; nothing from the cut order (S2-7, then S2-5) had to be cut.

## What went well

- **Parallel worktrees paid off.** S2-2 to S2-7 were built in separate git worktrees, each with its
  own Claude Code session, and merged as PRs #63–#68 on Dec 12.
- **Every Sprint 2 PR got a partner review.** Xinlai left a review on each feature PR (#54, #62–#69,
  #71, #73, #76, #77, #79, #80, #83, #90), which met the Sprint 1 action item.
- **The security reviewer improved the design.** Its Medium on #54 (a rule change between preview and
  approve) led to the venue row lock, reading the roster and rule inside the transaction, the split
  fingerprint and, later, the idempotent approve key (#62, #79).
- **Test-first held up under time pressure.** The feature PRs were built red → green;
  fast-check properties cover the split engine, set-aside and tip history; Stryker showed no surviving
  mutant changes a valid split.
- **Follow-ups became issues, not notes.** Review findings and our own testing turned into small
  issues (#70–#81) that were built and merged the same day.

## What didn't go well

- **Vercel's Hobby upload limit broke deploys.** On Dec 13 the many PR previews used up the 5000
  files/day CLI upload quota, so #96's preview and the production deploy after #95 failed. Fixed by
  uploading one archive per deploy (#97).
- **Dependabot was noisy.** Weekly grouped update PRs added review work during the sprint; #91
  changed it to monthly with at most 2 open.
- **Local setup still cost time.** The first red commit of S2-1 was blocked until Gitleaks was installed
  (the pre-commit hook needs it). Build output inside `.claude/worktrees/` also makes a repo-wide
  `npm run lint` / `npx prettier --check .` fail locally, while CI stays green.
- **Workflow PRs still skip the AI review.** PRs that change `ci.yml` (#60, #83, #90, #97) get no Claude
  review, so they rely on the human review alone.
- **Standups lived only in Teams.** The copies in [standups.md](standups.md) were not kept up to date.
- **Many PRs in a short window.** Most of the sprint's code merged on Dec 12–13, which left little time
  between a merge and the next dependent PR.

## Action items

| Action | Owner | When |
|---|---|---|
| Publish the blog post and add its link to the README | Both | Done (#107) |
| Record the 5–10 minute demo video; write one reflection each; submit the showcase form (#34) | Both | Done |
| Confirm the first production deploy after #97 works (https://tipfair-brown.vercel.app serves the new build) | Xinlai | Done |
| Build the preview in a separate job so PR code never shares a runner with `VERCEL_TOKEN` (#82 follow-up) | Open | After the course |
| Exclude `.claude/worktrees/` from the ESLint and Prettier ignore lists | Open | After the course |
| Copy standups from Teams into the repo at the end of each day | Both | Next project |

## Partner feedback

**Qiong → Xinlai**

- *What went well:* Xinlai did very well reviewing my PRs. She left a review on every Sprint 2 PR, from
  the pooling rules and the supervisor block to the rule builder, the e2e tests and the security
  scanning, so nothing I built went unchecked. She also did a lot of work keeping our cloud app
  running: she fixed the Vercel deploys when the upload limit broke them (#97), cut down the
  Dependabot noise (#91) and cleaned up old homework docs (#94). On top of that, she gave me many
  useful recommendations about my work, which made the features clearer and safer.
- *Looking ahead:* She did a great job this sprint, and working together went smoothly. I would be
  glad to work with her again on future projects.

**Xinlai → Qiong**

- *What went well:* Qiong shipped all seven Sprint 2 stories plus the follow-ups, test-first, with
  clear PR descriptions that made reviewing easy. Running six worktrees in parallel was a great call,
  and the extra security work (CodeQL, dependency review, idempotent approve) went beyond what we
  planned. The `/review-pr` skill made my reviews faster and more consistent.
- *Looking ahead:* Keep turning review findings into small issues, and keep the docs (CLAUDE.md,
  HANDOFF) updated in the same PR as the code. That habit made the hand-offs between us smooth.
