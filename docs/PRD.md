# TipFair — Product Requirements

## Problem
Small venues that pool tips split them by hand at the end of each shift. Rules vary, rounding errors
make shares not add up, staff can't see how their share was calculated, and some rules (e.g., giving
managers a share) break federal law without anyone noticing.

## Roles
| Role | Can do |
|---|---|
| OWNER | Create venue, invite users, assign roles, set pooling rules |
| MANAGER | Enter shift tips and hours, preview and approve splits, correct shifts (audited) |
| STAFF | View own shares, breakdowns, and history |

## Core Domain Rules (Split Engine)
Input: total tips in cents, and a list of entries `{ staffId, role, hours, points }`.

- **Weight** of each entry = `hours × points`. (Hours-only pooling = every role has 1 point.)
  Hours and points have at most 2 decimals; the engine computes weights exactly as integer
  hundredths (`round(hours × 100) × round(points × 100)`), so ties never depend on float rounding.
- **Base share** = `floor(total × weight / totalWeight)` in cents.
- **Leftover cents** (total − sum of base shares) go one cent at a time to entries with the
  largest fractional remainder; ties are broken by `staffId` ascending. This is deterministic.
- Entries with 0 hours get 0 cents.
- **Set-aside** (Story 9): a venue may let one job role keep N% (1–50) of each shift's tips. That
  role's members get `floor(total × N / 100)`, split among them by weight; everyone else splits the
  rest by weight. If either side has no weight, the whole total is split normally. The sum invariant
  and the leftover-cent rule hold within each side.
- Errors: negative total, negative hours or points, hours or points with more than 2 decimals,
  all weights zero while total > 0, any entry with role MANAGER or OWNER. Members whose job role is
  marked supervisor are kept out of the pool before the engine runs (Story 3).

## Feature 1 — Split Engine (built with TDD)
Acceptance criteria:
1. Splits by hours: $100.00 across 6h and 4h → 6000 and 4000 cents.
2. Splits by role points: server (1.0) and busser (0.5), equal hours → 2:1 ratio.
3. Sum of all shares always equals the total exactly.
4. $100.00 across 3 equal entries → 3334, 3333, 3333 (leftover cent to lowest staffId).
5. Total of 0 → every share is 0.
6. Zero-hour entries get 0.
7. Throws for negative values, all-zero weights with a positive total, or a MANAGER/OWNER entry.

## Feature 2 — Shift Split Preview (built with Explore → Plan → Implement → Commit)
A manager page where they enter a shift's total tips and each staff member's role and hours,
then see a preview table (name, hours, points, share in dollars) before approving.
Acceptance criteria:
1. Form validates inputs with Zod and shows field-level errors.
2. Preview uses the split engine; displayed shares add up to the total.
3. Invalid input (e.g., a manager in the list) shows a clear error instead of a table.

## User Stories (P3)

Features 1 and 2 above were built in HW4/HW5. P3 delivers the nine user stories below, tracked as GitHub
issues (full issue text: [`docs/sprints/issues.md`](sprints/issues.md)). Every story must also meet the
Security Acceptance Criteria at the end of this document.

### Story 1 — Create venue and invite users with roles (S1-7, #23)
> As an owner, I want to create my venue and invite managers and staff with assigned roles, so that
> everyone sees only what their role allows.

1. A signed-in user can create a venue and becomes its OWNER.
2. The owner can invite someone by email with role MANAGER or STAFF (demo: invite link, no real email needed).
3. Accepting an invite creates a membership with that role.
4. Only the OWNER can invite or change roles (server-side check, tested).
5. STAFF cannot open manager or owner pages (e2e test).

### Story 2 — Pooling rule settings: hours, role points, or a mix (S2-1, #26)
> As an owner, I want to set pooling rules by hours worked, by role points (e.g., server 1.0, busser 0.5),
> or a mix of both, so that the split matches how my venue actually works.

1. Owner can choose a rule type: hours only, role points only, or hours × points.
2. Owner can add and edit staff roles and their points (e.g., Server 1.0, Busser 0.5); defaults are seeded.
3. The rule is saved per venue and used by the shift preview.
4. Tests (written first): each rule type produces the expected split on a sample shift, and the sum
   always equals the total.
5. Only the OWNER can change rules.

### Story 3 — Block pooling rules that pay managers or supervisors (S2-2, #27)
> As an owner, I want the app to block rules that would give a share to managers or supervisors, so that
> our pool stays within the law.

1. Saving a rule or shift that gives points or a share to a MANAGER/OWNER (or a role marked supervisor)
   is rejected on the server.
2. The UI shows a clear message explaining why.
3. Tests (written first) for the rule-save path and the shift-approve path.

### Story 4 — Save a shift and approve its split (S1-8, #24)
> As a manager, I want to enter a shift's total tips and each staff member's hours, then preview the split
> before approving it, so that mistakes are caught before staff see them.

1. Manager picks staff from the venue's members instead of typing names.
2. Preview uses hours × role points from the venue's staff roles (rule types arrive with Story 2).
3. "Approve" saves the shift, entries and shares; status becomes APPROVED.
4. Staff see nothing for a shift until it is approved.
5. Only MANAGER (or OWNER) can approve; tested on the server.
6. e2e test: manager enters a shift, previews, approves; staff then sees their share.

### Story 5 — Show the leftover-cent rule in the breakdown (S2-3, #28)
> As a manager, I want every split to add up exactly to the total, with leftover cents assigned by a clear,
> consistent rule, so that no money is lost or created by rounding.

1. The preview and approved shift show which staff received a leftover cent and why.
2. A property-based test (fast-check) checks that shares always sum to the total for random inputs.
3. Same input always produces the same split (determinism test).

### Story 6 — Staff view of their share and breakdown (S2-4, #29)
> As a staff member, I want to see my share for each shift and a breakdown of how it was calculated, so
> that I can trust the number without asking.

1. Staff see a list of their approved shifts with their share.
2. Each shift shows: total tips, their hours, their points, their weight / total weight, and their share.
3. Staff can only see their own shares (server check + test).

### Story 7 — Staff tip history by week and month (S2-5, #30)
> As a staff member, I want to see my tip history by week and month, so that I can track my income over time.

1. Toggle between weekly and monthly totals.
2. Totals are computed in integer cents and match the sum of shifts (unit tests with week/month boundaries).
3. Only periods with tips are listed, one row per venue per period with the venue name; with no tips
   at all the section says "No tips yet." (changed by #70; empty periods used to show $0.00).

### Story 8 — Correct an approved shift with an audit log (S2-6, #31)
> As a manager, I want to correct an approved shift and have the change recorded in an audit log, so that
> every edit is traceable.

1. Manager can edit an approved shift's total or hours; the split is recalculated.
2. Each correction writes an `AuditLog` row: who, when, before, after, reason.
3. The audit log is visible to OWNER and MANAGER, not STAFF.
4. Audit rows cannot be edited or deleted through the app.

### Story 9 — Rule builder with templates, sentence blocks and live preview (S2-7, #32)
> As an owner, I want to set up a pooling rule by picking a template or building it from plain-language
> sentence blocks (e.g., "Servers get 2× what Bussers get", "The bar keeps 10% of food tips"), and see a
> live preview on a sample shift, so that setup doesn't require understanding every option. Nothing is
> saved until I approve it.

The rule builder is deterministic and uses no AI: each block maps directly to rule settings.

1. At least 3 templates (e.g., "Split by hours", "Servers 1.0 / Bussers 0.5", "Hours × role points").
2. At least 2 sentence blocks that convert to rule settings (role ratio; percentage set aside for a role).
3. A live preview on a sample shift updates as blocks change.
4. Nothing is saved until the owner clicks Approve.
5. Unit tests (written first) for block → rule conversion.

## Later Features (P3 sprints)
- Auth + roles, venue setup and invites (Story 1; sign-in and the role guard shipped in S1-2, #18)
- Saved pooling rules per venue (Stories 2–3)
- Shift approval, staff history view, audit log of corrections (Stories 4–8)
- Rule builder with templates, plain-language sentence blocks and a live preview; the owner approves
  before saving (Story 9). This replaces the earlier idea of drafting rules with Claude: the builder is
  deterministic and needs no AI API.

## Security Acceptance Criteria (Definition of Done)
- Every server action checks the user's role and venue membership.
- No secrets in the repo; `.env` is git-ignored.
- All inputs validated with Zod on the server.
- Full OWASP Top 10 mapping and the security Definition of Done: [`docs/claude/security.md`](claude/security.md).
