import { expect, test } from "@playwright/test";
import { requireTestDatabase, signInAs } from "./helpers/session";

// Seeded by `npx prisma db seed` (prisma/seed.ts, src/server/seed/demo-seed.ts).
const SHIFT_PAGE = "/venues/demo-venue/shifts/new";

test.describe("with a seeded database", () => {
  test.beforeEach(() => requireTestDatabase());

  test("staff filter Your shares by venue, date and amount; the filters live in the URL (#72)", async ({
    page,
    context,
    browser,
    baseURL,
  }) => {
    // A random past date far from other tests' shifts, so the date filter finds only this shift.
    // Past, not future: the manager's shift list shows the newest 100 by date, and future shifts
    // would push other tests' shifts (dated today) off it (#46).
    const day = String(1 + Math.floor(Math.random() * 28)).padStart(2, "0");
    const month = String(1 + Math.floor(Math.random() * 12)).padStart(2, "0");
    const year = new Date().getUTCFullYear() - 1 - Math.floor(Math.random() * 20);
    const date = `${year}-${month}-${day}`;

    await signInAs(context, baseURL!, "manager@example.com");
    await page.goto(SHIFT_PAGE);
    await page.getByLabel("Shift date").fill(date);
    await page.getByLabel("Total tips ($)").fill("123.45");
    await page
      .getByLabel("Staff 1", { exact: true })
      .selectOption({ label: "Sam Server · Server" });
    await page.getByLabel("Staff 1 hours").fill("6");
    // The form starts with two staff rows; this shift has Sam only.
    await page.getByRole("button", { name: "Remove staff 2" }).click();
    await page.getByRole("button", { name: "Preview split" }).click();
    // Sam is the only staff member on this shift, so the share is the whole total.
    await expect(
      page.getByRole("table", { name: "Split preview" }).getByRole("row", { name: /Sam Server/ }),
    ).toContainText("$123.45");
    await page.getByRole("button", { name: "Approve split" }).click();
    await expect(page.getByRole("status")).toHaveText(
      "Shift approved. Staff can now see their shares.",
    );

    const staffContext = await browser.newContext();
    await signInAs(staffContext, baseURL!, "sam@example.com");
    const staffPage = await staffContext.newPage();
    await staffPage.goto("/dashboard");

    const filters = staffPage.getByRole("form", { name: "Filter your shares" });
    await filters.getByLabel("From").fill(date);
    await filters.getByLabel("To").fill(date);
    await filters.getByLabel("Venue").selectOption({ label: "Demo Café" });
    await filters.getByLabel("Min $").fill("123.45");
    await filters.getByLabel("Max $").fill("123.45");
    await filters.getByRole("button", { name: "Filter" }).click();

    await expect(staffPage).toHaveURL(
      new RegExp(`from=${date}&to=${date}&venue=demo-venue&min=123\\.45&max=123\\.45`),
    );
    const shares = staffPage.getByRole("table", { name: "Your approved shares" });
    const rows = shares.getByRole("row").filter({ hasText: date });
    await expect(rows.first()).toContainText("Demo Café");
    await expect(rows.first()).toContainText("$123.45");
    // Every listed share matches: no row with another date.
    await expect(shares.getByRole("row").filter({ hasText: /\d{4}-\d{2}-\d{2}/ })).toHaveCount(
      await rows.count(),
    );

    // A reload keeps the filter (it lives in the URL).
    await staffPage.reload();
    await expect(filters.getByLabel("From")).toHaveValue(date);

    // A range with no shares says so, and Clear filters goes back to the full list.
    await staffPage.goto("/dashboard?from=2001-01-01&to=2001-01-02");
    await expect(staffPage.getByText("No shares match these filters.")).toBeVisible();
    await filters.getByRole("link", { name: "Clear filters" }).click();
    await expect(staffPage).toHaveURL(/\/dashboard$/);
    await expect(staffPage.getByRole("table", { name: "Your approved shares" })).toBeVisible();

    // An invalid value shows a field message, not an error page.
    await staffPage.goto("/dashboard?min=abc");
    await expect(filters.getByLabel("Min $")).toHaveAccessibleDescription(
      "Enter an amount like 12.50",
    );
    await staffContext.close();
  });
});
