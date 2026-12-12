import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { requireTestDatabase, signInAs } from "./helpers/session";

// Seeded by `npx prisma db seed` (prisma/seed.ts, src/server/seed/demo-seed.ts).
const SHIFT_PAGE = "/venues/demo-venue/shifts/new";

function dollars(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

test("a signed-out visit to the shift page lands on the sign-in page (#24)", async ({ page }) => {
  await page.goto(SHIFT_PAGE);

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("button", { name: "Sign in with Google" })).toBeVisible();
});

// Signed-in tests need the seeded test database (CI: Postgres service; see e2e/helpers/session.ts).
test.describe("with a seeded database", () => {
  test.beforeEach(() => requireTestDatabase());

  test("manager enters a shift, previews, approves; staff then sees their share (#24)", async ({
    page,
    context,
    browser,
    baseURL,
  }) => {
    // Sam Server 6h × 1.0 and Ben Busser 4h × 0.5 → weights 6 : 2, so Sam gets 3/4.
    // A fresh total per run keeps this run's share distinguishable from earlier runs.
    const unit = 1000 + Math.floor(Math.random() * 9000);
    const totalCents = 4 * unit;
    const samCents = 3 * unit;
    const benCents = unit;

    await signInAs(context, baseURL!, "manager@example.com");
    await page.goto(SHIFT_PAGE);

    await page.getByLabel("Total tips ($)").fill((totalCents / 100).toFixed(2));
    await page
      .getByLabel("Staff 1", { exact: true })
      .selectOption({ label: "Sam Server · Server" });
    await page.getByLabel("Staff 1 hours").fill("6");
    await page
      .getByLabel("Staff 2", { exact: true })
      .selectOption({ label: "Ben Busser · Busser" });
    await page.getByLabel("Staff 2 hours").fill("4");
    await page.getByRole("button", { name: "Preview split" }).click();

    const preview = page.getByRole("table", { name: "Split preview" });
    await expect(preview.getByRole("row", { name: /Sam Server/ })).toContainText(dollars(samCents));
    await expect(preview.getByRole("row", { name: /Ben Busser/ })).toContainText(dollars(benCents));

    // CSV export of the preview (moved here from the old public-page spec, #8).
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export CSV" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("shift-split.csv");
    expect(await readFile(await download.path(), "utf8")).toBe(
      "name,role,hours,tips\r\n" +
        `Sam Server,STAFF,6,${(samCents / 100).toFixed(2)}\r\n` +
        `Ben Busser,STAFF,4,${(benCents / 100).toFixed(2)}\r\n`,
    );

    await page.getByRole("button", { name: "Approve split" }).click();
    await expect(page.getByRole("status")).toHaveText(
      "Shift approved. Staff can now see their shares.",
    );

    const staffContext = await browser.newContext();
    await signInAs(staffContext, baseURL!, "sam@example.com");
    const staffPage = await staffContext.newPage();
    await staffPage.goto("/dashboard");

    const shares = staffPage.getByRole("table", { name: "Your approved shares" });
    await expect(
      shares
        .getByRole("row")
        .filter({ hasText: "Demo Café" })
        .filter({ hasText: dollars(samCents) }),
    ).toHaveCount(1);

    // The breakdown (#29): total tips, hours, points, weight / total weight (6 of 8), share.
    const breakdown = shares
      .getByRole("row", { name: /^Breakdown of your .* share at Demo Café$/ })
      .filter({ hasText: `Your share${dollars(samCents)} of ${dollars(totalCents)}` });
    await expect(breakdown).toHaveCount(1);
    await breakdown.getByText("Breakdown", { exact: true }).click();
    await expect(breakdown).toContainText(
      `Total tips${dollars(totalCents)}Your hours6Your points1Your weight / total weight6.00 / 8.00`,
    );

    // Tip history (#30): this week includes the share just approved; toggle to months.
    const weekly = staffPage.getByRole("table", { name: "Tip history by week" });
    await expect(weekly.getByRole("row").nth(1)).not.toContainText("$0.00");
    await staffPage.getByRole("button", { name: "Monthly" }).click();
    await expect(staffPage.getByRole("table", { name: "Tip history by month" })).toBeVisible();
    await staffContext.close();
  });

  test("STAFF cannot open the shift page (#24 AC5)", async ({ page, context, baseURL }) => {
    await signInAs(context, baseURL!, "sam@example.com");

    await page.goto(SHIFT_PAGE);

    // notFound() runs after Cache Components starts streaming, so the status stays 200:
    // Next renders the not-found UI with noindex instead (see next docs, streaming.md).
    await expect(page.getByText("This page could not be found.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Preview split" })).toHaveCount(0);
  });
});
