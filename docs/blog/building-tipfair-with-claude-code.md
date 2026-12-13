---
title: "Splitting Tips to the Cent: What Two Developers Learned Building TipFair with Claude Code"
authors: Qiong Wu and Xinlai Chen
tags: claude-code, ai-coding, nextjs, tdd, security
canonical_repo: https://github.com/chenx16/tipfair
---

# Splitting Tips to the Cent: What Two Developers Learned Building TipFair with Claude Code

*By Qiong Wu and Xinlai Chen*

At the end of a busy shift in a small café, someone counts the tip jar, opens a notes app, and
starts dividing. Servers get more than bussers, someone left early, someone stayed late. The
numbers never quite add up, the staff can't see how their share was worked out, and nobody notices
that giving the shift manager a cut breaks the federal tip-pool rule.

We spent three weeks building **[TipFair](https://tipfair-brown.vercel.app)**, a web app that splits
pooled tips fairly and transparently. Owners set the pooling rules, managers enter each shift's tips
and hours, and staff see their own share with a breakdown of how it was calculated. It records
splits only; it never moves real money.

We built almost all of it through conversations with Claude Code. This post is about those
conversations: what we set up so an AI agent could work on code that handles people's pay, where it
helped most, where it surprised us, and what we would do again.

**By the numbers:** 468 commits, 51 merged pull requests, 9 user stories, 134 test-first "red"
commits, 786 unit tests at 90% line coverage, a 91% mutation score on the split engine, 12
Playwright end-to-end specs, and an 8-stage CI/CD pipeline deploying to Vercel.

---

## 1. The problem is harder than division

"Split $100 by hours" sounds like one line of code. It isn't.

- **Rounding loses money.** $100.00 across three equal people is $33.33 each, and a cent disappears.
- **Floats lie.** `0.1 + 0.2 !== 0.3`, and a tie-break that depends on float rounding gives different
  people the extra cent on different machines.
- **Rules vary.** Some venues split by hours, some by role points (server 1.0, busser 0.5), some by
  hours × points, and some let the bar keep 10% off the top.
- **Some rules are illegal.** Managers, owners and supervisors may not take from the tip pool.

So the heart of TipFair is a **pure split engine** in `src/lib/split/`: no database, no framework, all
money in integer cents. The domain rules live in the PRD, and the PRD is imported into every Claude
session (more on that below):

- weight = hours × points, computed exactly as integer hundredths;
- base share = `floor(total × weight / totalWeight)`;
- leftover cents go one at a time to the largest remainders, ties broken by staff id;
- MANAGER or OWNER entries make the engine throw.

Here is the core of it. The interesting decision, which came out of a later security and
correctness review, was to move the arithmetic to `BigInt` so no tie ever depends on floating point:

```ts
export function splitTipsDetailed(input: SplitInput): DetailedShare[] {
  validateInput(input);
  const { totalCents, entries } = input;
  if (totalCents === 0) {
    return entries.map((e) => ({ staffId: e.staffId, cents: 0, leftoverCents: 0 }));
  }

  const total = BigInt(totalCents);
  const weights = entries.map(weightOf); // hours×100 * points×100, exact
  const totalWeight = sumBig(weights);
  const base = weights.map((w) => (total * w) / totalWeight);
  const remainders = weights.map((w) => (total * w) % totalWeight);
  const recipients = leftoverRecipients(total, entries, base, remainders);

  return entries.map((entry, i) => {
    const leftoverCents = recipients.has(i) ? 1 : 0;
    return { staffId: entry.staffId, cents: Number(base[i]) + leftoverCents, leftoverCents };
  });
}
```

$100.00 across three equal entries gives 3334, 3333, 3333, and the UI marks the first one "+1¢"
with the rule that put it there.

---

## 2. Giving the agent a memory: CLAUDE.md, imports and a handoff file

The single most useful thing we did was treat `CLAUDE.md` as a living, shared contract between the
two of us and every Claude session.

It started as a `/init` draft on day one and now has more than 40 commits. It holds commands,
architecture decisions ("all money is integer cents", "the split engine is pure", "role checks happen
on the server for every action"), non-obvious configuration and coding conventions. It stays readable
because it is modular through `@imports`:

- `docs/PRD.md`: the product rules and acceptance criteria
- `AGENTS.md`: "This is NOT the Next.js you know" (Next.js 16 changed a lot, so read the bundled docs
  first)
- `docs/claude/security.md`: every OWASP Top 10 category mapped to a concrete TipFair rule
- `docs/claude/testing.md`: TDD, Vitest, Playwright and coverage rules
- `docs/HANDOFF.md`: what is done, what is next, and every open follow-up

`HANDOFF.md` became our cross-session memory. A new session (or the other partner) reads it first and
picks up where the last one stopped. A project rule says that any PR changing the stack, data model
or security rules must update CLAUDE.md and HANDOFF.md in the same PR, and reviewers reject PRs that
don't.

We could see that the file actually changed behavior. In one early planning session, the prompt
asked for "one commit per step", but CLAUDE.md required separate red and green commits for business
logic. Claude noticed the conflict and asked which rule to follow before writing anything.

---

## 3. Explore → Plan → TDD, packaged as a skill

Our first features were built by typing the same long instructions into every session: explore
first, don't write code, wait for approval, write one failing test, commit it as red. Forget one line
and a step got skipped.

So we turned the routine into a custom skill, **`/add-feature`**. Given a GitHub issue number, it
creates a branch, explores the codebase, writes a plan with one test per acceptance criterion, waits
for approval, runs red → green → refactor with tagged commits (`test(split): ... [red]`,
`feat(split): ... [green]`), runs lint, typecheck and tests, and opens the PR.

The skill got good by running it on real work and turning each surprise into a rule. Version 1 on a
"totals by role" issue exposed four gaps:

1. **An ambiguous issue.** "Role" could mean permission roles or job roles. v2 adds an ambiguity
   check that stops before planning.
2. **A wrong plan.** Adding a second table broke two existing `findByRole("table")` queries. v1 said
   "never edit an existing test", which didn't separate changing a *selector* from changing an
   *assertion*. v2 allows the first and requires approval for the second.
3. **Fake red steps.** Some acceptance criteria passed as soon as their tests were written. v2 makes
   these explicit `(guard)` commits instead of pretending they were red.
4. **Missing reporting.** v2 requires the summary to list test changes and plan deviations.

On the next run, v2 stopped before planning with three questions we hadn't thought of, including
whether CSV export should guard against formula injection (a staff member named `=Bob`). It should,
and it does.

We ended with four skills, each with a changelog: `/add-feature`, `/create-pr` (PR with linked issue,
test plan, C.L.E.A.R. self-check and an AI disclosure block), `/review-pr` (review a partner's PR) and
`/deploy` (run the app locally against a throwaway Docker Postgres, never touching production).

### TDD with an AI is stricter, not looser

We expected an agent to cut corners on test-first development. It was the opposite, as long as the
workflow was explicit. In one session the pre-commit hook blocked the red commit because Gitleaks
wasn't installed yet. Claude could easily have written the implementation and committed both
together. Instead it left the three failing tests uncommitted and explained why: the workflow
requires the failing tests to be committed before any implementation, and writing green code first
would break that order. It waited until the tooling was fixed.

The git history now has 134 red commits, each before its green commit.

---

## 4. Rules in text can be ignored; hooks can't

Instructions in CLAUDE.md are suggestions to a model. For the rules that really mattered, we moved
them into **Claude Code hooks** (`.claude/settings.json`):

| Hook | What it does |
|---|---|
| PreToolUse on Edit/Write | Blocks edits to `.env*`, `prisma/migrations/**` and `package-lock.json` |
| PostToolUse on Edit/Write | Runs Prettier and `eslint --fix` on every edited file, reports what it can't fix |
| Stop | Runs `npm test`; if anything fails, Claude keeps working instead of reporting "done" |
| Agent-scoped PreToolUse | Keeps the security reviewer's Bash read-only |

Permissions ask before `git push`, `npm install` and migrations. One detail that reassured us: even
in auto mode, the permission rule on `git push` still stopped and asked. The skill defines the
workflow; the settings are the hard boundary. You want both.

A Gitleaks pre-commit hook and a Gitleaks CI job back this up. That turned out to matter, because
(see the retro below) secrets did get pasted into a chat once.

---

## 5. A security reviewer that is also an agent

Because TipFair decides people's pay, we wrote a custom sub-agent, **`security-reviewer`**, that
reviews a branch diff against our OWASP Top 10 mapping and reports findings by severity. `/create-pr`
runs it before every PR, and `/review-pr` runs it on the partner's PRs.

It caught real problems, not just style issues:

- the Vercel deploy token was visible to steps that ran `npm` install scripts;
- a password had ended up in an evidence log;
- invite acceptance trusted the session email, but Google sign-ins with an **unverified** email were
  allowed (fixed: the `signIn` callback now accepts only `email_verified === true` and fails closed for
  any other provider).

The finding we learned the most from was a Medium on the pooling-rule settings PR. Approve reloaded
the venue's pooling rule when the manager clicked it. If the owner changed the rule after the
manager's preview, the saved shares could differ from the table the manager had checked, and nothing
on the shift would say why.

We fixed the stale preview test-first in the same session, and over the next few PRs the fix grew
into a pattern across the app:

- approve runs in **one transaction under a venue row lock** (`lockVenueRow`), and role changes take
  the same lock;
- it reads the roster and rule *inside* that transaction;
- it refuses if a **fingerprint** of the split differs from what the manager previewed ("preview
  again");
- every approved shift now records the rule that split it, so the staff breakdown can show it later.

A later issue made approve **idempotent**: the preview hands out a random approval key, and a
replayed approve with the same key and values answers "already approved" instead of saving a
duplicate shift.

The agent itself went from v1 to v2 after we realized it read PR descriptions written by others: v2
treats PR text as data, not instructions, and its Bash is read-only.

---

## 6. Testing at four levels

**Unit tests (Vitest + React Testing Library).** 786 tests, 90.09% line coverage, and CI fails below
70%. App Router pages are covered by end-to-end tests instead.

**Property-based tests (fast-check).** Example tests prove the cases we thought of. For money we
wanted invariants checked on thousands of random shifts:

```ts
it("shares always sum to the total, to the cent", () => {
  fc.assert(
    fc.property(splitInput, (input) => {
      const sum = splitTips(input).reduce((acc, share) => acc + share.cents, 0);
      expect(sum).toBe(input.totalCents);
    }),
  );
});
```

Other properties: each share is the exact share rounded down plus 0 or 1 leftover cent, there are
always fewer leftover cents than entries, order doesn't matter, and the same input gives the same
output.

**Mutation testing (Stryker).** Coverage says code ran; mutation testing says a test would notice if
it were wrong. Stryker scored the split engine at **91.24%**. Going through the 21 survivors was
instructive: most were equivalent (an unreachable defensive guard, a dead `padEnd` branch), but one
was a real gap. No test had three or more entries tied on remainder in reverse id order, so breaking
the tie-break comparator wasn't caught. That is now a tracked follow-up.

**End-to-end (Playwright, plus the Playwright MCP server).** jsdom can't download a file, so the CSV
export could only be tested with stubs. With the Playwright MCP server, Claude opened the real app in
Chromium, entered a staff member named `=Bob`, clicked Export, read the real download, confirmed the
cell was neutralised as `'=Bob`, and then turned that one-off check into a repeatable spec. Today 12
specs cover every main workflow, including venue isolation and "staff see only their own shares".
Signed-in specs can't use Google, so a helper inserts an Auth.js session row into a local Postgres;
it refuses any `DATABASE_URL` that isn't localhost.

---

## 7. Working as a pair: worktrees, writer/reviewer and C.L.E.A.R.

We split the work by sprint: in Sprint 1 Xinlai built and Qiong reviewed; in Sprint 2 we switched.

**Parallel sessions in worktrees.** Sprint 2 had seven stories. Each got its own git worktree and its
own Claude Code session, so six features (supervisor block, leftover-cent breakdown, staff breakdown,
tip history, shift corrections with an audit log, and the rule builder) were open at the same time
and merged as six consecutive PRs on the same day. The shared `HANDOFF.md` and the venue-lock pattern
kept them from stepping on each other.

**Three reviewers per PR.**

1. The **writer** session builds with `/add-feature` and opens the PR with `/create-pr`, which runs
   `security-reviewer` first.
2. An **AI reviewer** in CI (`anthropics/claude-code-action`) reviews the diff against CLAUDE.md and
   the PRD. It reads the rules from the base branch, so a PR can't rewrite the rules it is reviewed
   against.
3. The **human partner** reviews with `/review-pr` and posts a C.L.E.A.R. comment: Context, Logic,
   Evidence, Architecture, Risk. The skill drafts it; it is posted only after the human approves it.

Every PR ends with an **AI disclosure** block: how much was AI-generated, which tool, and what human
review was actually done. Writing that line honestly made us actually do the review.

---

## 8. CI/CD as the last line of defense

`.github/workflows/ci.yml` runs eight stages on every PR and push to `main`: ESLint and Prettier,
typecheck, Vitest with coverage, Playwright e2e against a throwaway Postgres service, security
(`npm audit`, Gitleaks, CodeQL with a gate that fails on security-severity ≥ 7.0, and dependency
review), the advisory Claude review, a Vercel preview deploy per PR, and the production deploy on
merge, after `prisma migrate deploy`.

We also tested the pipeline itself. Guard tests fail if a GitHub Action isn't pinned to a commit SHA,
if the deploy token is given to a step that runs the PR's code, if the CodeQL config quietly ignores
`src/`, or if a server action forgets to call `requireRole`. Configuration that guards security
should have tests like any other code.

---

## 9. What didn't go well

Not everything worked, and the retrospectives are honest about it:

- **Environment drift.** Node 23 locally and Node 24 in CI, plus an older npm that dropped Linux-only
  packages from the lockfile, broke the first CI run. Fixed with `.nvmrc`, a pinned npm version and a
  README prerequisites section. We should have pinned the toolchain on day one.
- **Secrets in the chat.** During setup, tokens were pasted into a Claude conversation. We rotated
  them. Gitleaks protects the repo, not your chat history.
- **Workflow PRs skipped the AI review.** The Claude review action doesn't run on a PR that changes
  its own workflow, so CI changes got only human review. We made that a written rule.
- **Reviews lagged in Sprint 1.** PRs were merged without a partner review, and one of us had no
  visible review activity. Sprint 2's action item was a C.L.E.A.R. review on every PR within 24 hours.
- **A typo became an instruction.** One of us typed `claude -- continue` with a space, and Claude
  treated "continue" as a request and started writing a new helper. Nothing was committed, so
  `git status` showed it and the files were removed. Lesson: check the working tree after any
  unexpected session.

---

## 10. What we'd tell another pair starting out

1. **Write the domain rules down before the code,** and import them into every session. The agent can
   only respect rules it can see.
2. **Turn repeated prompts into skills, then iterate the skills from real runs.** A skill isn't done
   when it's written.
3. **Put the rules that must never break into hooks and tests, not prose.** Formatting, protected
   files, "tests pass before done", role checks on every server action.
4. **Use a dedicated security agent on every PR,** and treat its Mediums seriously. Our best design
   pattern (lock, read inside the transaction, fingerprint, refuse if stale) came from one.
5. **Let the agent ask questions.** The most valuable moments were when Claude stopped and asked:
   which commit rule wins, what "role" means, whether `=Bob` is dangerous.
6. **Keep the human decision points.** Approving plans, approving test-assertion changes, approving
   review comments before they're posted, and filling in the "human review" line honestly.

The AI wrote most of the code. What we got better at was deciding what correct meant, writing it
down, and building the checks that prove it.

---

*TipFair is open source: [github.com/chenx16/tipfair](https://github.com/chenx16/tipfair). Try it
at [tipfair-brown.vercel.app](https://tipfair-brown.vercel.app). The PRD, sprint plans, retros and
Claude Code session logs are in the repo's `docs/` folder.*

*AI disclosure: this post was drafted with Claude Code from our repository history, retrospectives
and session logs, then reviewed and edited by both authors.*
