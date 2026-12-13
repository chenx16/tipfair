import { expect, test } from "@playwright/test";
import { createShares, requireTestDatabase, signInAs } from "./helpers/session";

test.describe("with a seeded database", () => {
  test.beforeEach(() => requireTestDatabase());

  test("staff page through more than 50 shares, keeping the filters (#74)", async ({
    page,
    context,
    baseURL,
  }) => {
    // 55 shares in a random past year no other test uses, so the year filter finds exactly
    // these. Past, not future: the manager's shift list shows the newest 100 by date, and future
    // shifts would push other tests' shifts (dated today) off it. Counted back from this year, so
    // it stays in the past as time goes on (the fixed 2002–2039 range had future years, #46).
    const year = new Date().getUTCFullYear() - 1 - Math.floor(Math.random() * 20);
    // Years repeat across runs on the same database, so each run's shares also get their own
    // random amounts, and the filters below select only this run's 55.
    const base = 100_000 + Math.floor(Math.random() * 9_000_000);
    createShares("sky@example.com", 55, year, base);
    const dollars = (cents: number): string => (cents / 100).toFixed(2);
    const filters = `from=${year}-01-01&to=${year}-12-31&min=${dollars(base)}&max=${dollars(base + 54)}`;
    await signInAs(context, baseURL!, "sky@example.com");

    await page.goto(`/dashboard?${filters}`);
    const pager = page.getByRole("navigation", { name: "Pages of your shares" });
    const shares = page.getByRole("table", { name: "Your approved shares" });
    const shareRows = shares.getByRole("row").filter({ hasText: `${year}-` });

    await expect(pager).toContainText("Showing 1–50 of 55 shares.");
    await expect(shareRows).toHaveCount(50);
    await expect(shareRows.first()).toContainText(`${year}-02-24`); // newest: Jan 1 + 54 days

    await pager.getByRole("link", { name: "Older shares →" }).click();
    await expect(page).toHaveURL(new RegExp(`${filters.replaceAll(".", "\\.")}&page=2$`));
    await expect(pager).toContainText("Showing 51–55 of 55 shares.");
    await expect(shareRows).toHaveCount(5);
    await expect(shareRows.last()).toContainText(`${year}-01-01`); // oldest
    await expect(pager.getByRole("link", { name: "Older shares →" })).toHaveCount(0);

    await pager.getByRole("link", { name: "← Newer shares" }).click();
    await expect(pager).toContainText("Showing 1–50 of 55 shares.");

    // A page past the end, and an invalid page, say so instead of failing.
    await page.goto(`/dashboard?${filters}&page=9`);
    await expect(pager).toContainText("There are no shares on page 9.");
    await page.goto(`/dashboard?${filters}&page=abc`);
    await expect(pager).toContainText("Pick a page from the list");
    await expect(pager).toContainText("Showing 1–50 of 55 shares.");
  });
});
