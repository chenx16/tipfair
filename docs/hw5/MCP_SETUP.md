# MCP Setup — Playwright

TipFair uses the Playwright MCP server so Claude Code can open the running app in a real browser, click through flows, and turn what it sees into Playwright E2E tests.

The configuration is committed in `.mcp.json` at the repo root, so anyone who clones the repo gets the same server.

## How it was added (one time, already done)

```bash
claude mcp add --scope project playwright -- npx @playwright/mcp@latest
```

`--scope project` writes the server to `.mcp.json` (committed to git) instead of a personal config:

```json
{
  "mcpServers": {
    "playwright": {
      "type": "stdio",
      "command": "npx",
      "args": ["@playwright/mcp@latest"],
      "env": {}
    }
  }
}
```

## How to reproduce (after cloning the repo)

1. Install dependencies: `npm install`
2. Install the Playwright browser: `npx playwright install chromium`
3. Start Claude Code in the repo: `claude`
4. The first time, Claude Code asks whether to use the new project MCP server from `.mcp.json`. Choose **"Use this MCP server"** (not "all future MCP servers", so new servers added to the repo later still need approval).
5. Run `/mcp` and confirm `playwright` shows **✔ connected** with 25 tools.
6. For browser tasks, start the app with `npm run dev` (or let `npm run test:e2e` start it through `webServer` in `playwright.config.ts`).

## What it enables

Before MCP, Claude Code could only test TipFair through Vitest + jsdom. jsdom has no real downloads, no `URL.createObjectURL` and no `Blob.text()`, so the Export CSV feature (#8) could only be tested with stubs. The `/add-feature` summary for #8 listed this as a follow-up: the download had never been checked in a real browser.

With the Playwright MCP server, Claude can:

- open the real app in Chromium, read the page's accessibility snapshot, fill forms and click buttons,
- capture a real file download and read its contents,
- take screenshots,
- and then write the same flow as a repeatable `@playwright/test` spec.

## Demo — verifying issue #8 (Export CSV) in a real browser

**Prompt given to Claude Code:** use the Playwright MCP server (not Bash) to check issue #8 in a real browser, then turn the flow into an e2e test.

**What Claude did through MCP tools** (`browser_navigate`, `browser_snapshot`, `browser_type`, `browser_click`, `browser_take_screenshot`, …):

1. Opened `http://localhost:3000/shifts/preview`. The snapshot showed **Export CSV [disabled]** before any preview (issue #8 AC4).
2. Entered a $100.00 total, Alice (5 h) and `=Bob` (3 h), and clicked **Preview split**.
3. Saw the Split preview table (Alice $62.50, =Bob $37.50, Total $100.00), the Totals by role table (STAFF $100.00), and Export CSV enabled.
4. Clicked **Export CSV** and captured the real download `shift-split.csv`:

   ```
   name,role,hours,tips
   Alice,STAFF,5,62.50
   '=Bob,STAFF,3,37.50
   ```

   `=Bob` is prefixed with `'`, so the formula-injection guard works in a real browser, not only in jsdom.
5. Saved a screenshot of the page (`mcp-browser-screenshot.png` in this folder).

**What it produced:**

- `playwright.config.ts` (testDir `e2e`, `webServer` runs `npm run dev`, `reuseExistingServer: true`)
- `e2e/export-csv.spec.ts`, which repeats the flow and asserts the exact CSV contents, including the `'=Bob` guard and CRLF line endings
- `npm run test:e2e` script, and `/test-results/`, `/playwright-report/`, `/.playwright-mcp/` added to `.gitignore`

**Results:** `npm run test:e2e` → 1 passed. `npm test` → 142 passed (Vitest still only runs `src/` tests). Typecheck clean, lint 0 errors.

The full session log is in `mcp-session-log.txt` in this folder.
