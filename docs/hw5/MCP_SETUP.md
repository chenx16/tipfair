# MCP Setup — Playwright

TipFair uses the Playwright MCP server so Claude Code can open the running app in a real browser, click through flows, and turn what it sees into Playwright E2E tests.

The configuration is committed in `.mcp.json` at the repo root, so anyone who clones the repo gets the same server.

## How it was added (one time, already done)

```bash
claude mcp add --scope project playwright -- npx @playwright/mcp@latest
```

`--scope project` writes the server to `.mcp.json` (committed to git) instead of a personal config.

## How to reproduce (after cloning the repo)

1. Install dependencies: `npm install`
2. Install the Playwright browser: `npx playwright install chromium`
3. Start the app: `npm run dev` (leave it running)
4. In a second terminal, start Claude Code in the repo: `claude`
5. The first time, Claude Code asks whether to trust the project MCP server from `.mcp.json`. Approve it.
6. Run `/mcp` and confirm `playwright` shows as connected.

## What it enables

<!-- Fill in after the demo: what task you ran, what Claude did in the browser, and what was not possible before. -->

## Demo

<!-- Fill in after the demo: the prompt you used, screenshots, and the E2E test file it produced. -->
