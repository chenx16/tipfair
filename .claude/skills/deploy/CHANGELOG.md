# /deploy skill — changelog

## v1

Initial version. "Deploy" means running TipFair on this machine, as agreed with the user when the skill was
written: the Next dev server (`npm run dev`, not a production build) on `http://localhost:3000`, against a
throwaway `postgres:17-alpine` container (`tipfair-local-db`, `127.0.0.1:55432`, trust auth, the same image as
CI's e2e job), migrated with `prisma migrate deploy` and seeded with the demo venue. The database URL is fixed
in the skill and set inline on every command, so a database command can never fall back to `.env` (which may
point at Neon production). `AUTH_SECRET` is generated per run and never printed.

Steps: preflight (Node vs `.nvmrc`, port 3000, Docker) → local database → dependencies → dev server →
smoke check (`/`, `/privacy`, `/terms`, signed-out `/dashboard`, log errors) → report. Optional
`--demo-session[=<email>]` creates a 1-hour Auth.js session for a seeded user with `e2e/helpers/db-task.ts`,
because Google sign-in cannot be automated. `/deploy stop` stops the dev server and the container (keeps
its data). Production deploys stay on GitHub Actions → Vercel.

First run (Dec 11, 2026, macOS, Node 26 against `.nvmrc` 24, Docker 28): steps 1–7 worked. One fix came out
of it: keeping the env prefix in a shell variable dropped `DIRECT_URL` under zsh. Prisma refused to run only because
that worktree had no `.env`; in a checkout with one, Prisma would have taken `.env`'s `DIRECT_URL`. The skill
now says to write the prefix out literally, and runs a read-only `prisma migrate status` first and stops unless
it reports `localhost:55432`.

`/deploy stop` was tried right after: killing the parent `next dev` freed port 3000 and `docker stop` left the
container `Exited (0)`. Step 8 now says the listener is named `next-server (v16…)`, not `next dev`, and checks
its working directory and parent before killing.

Security review on PR (security-reviewer agent, before opening): Medium 1 — the no-Docker mode started the
dev server without the prefix, so a sign-in would have used `.env`'s database; it now keeps the prefix
pointing at the (absent) local container, so DB access fails closed. Low 1 — a running server is reused only
if this session's `/deploy` started it. Low 2 — Step 7 repeats the `migrate status` host check before creating
a session.

PR #56 review (claude[bot]): never reuse a server already on port 3000 (a leftover log proved nothing about
its database); check an existing container's port binding is `127.0.0.1:55432` before using it; ignore the
non-zero exit of `migrate status` on a new database and decide on the `Datasource` line only; a Linux note for
starting Docker; start the dev server with `-H 127.0.0.1` (`next dev` defaults to `0.0.0.0`), which also
closes the security review's open Low.

Includes the same "When to run" rule as `/add-feature` and `/create-pr` v2.1+: the skill runs only when the
user asked for it directly in this session.
