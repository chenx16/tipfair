# TipFair

Split pooled tips fairly and transparently for small restaurants and cafés. Product requirements:
[docs/PRD.md](docs/PRD.md). Current project status and what to pick up next:
[docs/HANDOFF.md](docs/HANDOFF.md).

## Getting started

**Production:** https://tipfair-brown.vercel.app (sign in, then open a venue's "Enter a shift"
page from `/dashboard`)

### Prerequisites (in this order)

1. **Node 24** — run `nvm use` in the repo root (version comes from `.nvmrc`).
2. **npm 11.19.1** — `npm install -g npm@11.19.1`. Older npm versions drop the Linux-only packages from
   `package-lock.json`, which breaks CI. Never commit a lockfile change you didn't intend.
3. **Gitleaks** — `brew install gitleaks` **before** `npm install`. `npm install` enables the
   pre-commit hook, and the hook refuses every commit if Gitleaks is missing.
4. `npm install`

### Local setup

1. Copy `.env.example` to `.env` and ask Xinlai for `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`,
   `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`. Never commit `.env`. Google sign-in on localhost needs
   `http://localhost:3000/api/auth/callback/google` in the OAuth client's authorized redirect URIs.
2. Seed the database: `npx prisma db seed`
3. Start the dev server: `npm run dev` → http://localhost:3000

### Workflow

- One branch (or git worktree) per issue, e.g. `feat/18-auth-roles`. Never commit to `main`.
- Build with `/add-feature` in Claude Code.
- Open PRs with `/create-pr`: it runs the `security-reviewer` agent and fills in the AI disclosure.
- CI has 8 stages (lint, typecheck, unit + coverage, e2e, audit, secret scan, Claude review, deploy).
  Production deploys when a PR merges to `main`.
- **Previews:** every PR from a branch in this repo gets a Vercel preview. One "Preview" comment on
  the PR shows its URL, the commit it was built from and the time, and is updated on each push
  ("building…" while CI runs, with the previous URL marked outdated). Fork and Dependabot PRs get
  no preview (CI gives them no secrets); their checks do not fail because of it. Google sign-in
  works on production and localhost only, not on previews.
- The Claude PR review is skipped on any PR that changes `.github/workflows/ci.yml` (the action only
  runs when the workflow file matches `main`), so those PRs need a careful human review.

See [CLAUDE.md](CLAUDE.md) for commands, architecture rules and coding conventions.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
