import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

/**
 * TODO(#24): after S1-7 (#23) merges, replace with its seeded-session sign-in helper.
 * Kept as a placeholder so this spec does not grow its own copy of that helper.
 */
async function signInAs(page: Page, email: string): Promise<void> {
  void page;
  throw new Error(`S1-7's sign-in helper is not merged yet (wanted ${email})`);
}

function dollars(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

test("a signed-out visit to the shift page lands on the sign-in page (#24)", async ({ page }) => {
  await page.goto("/venues/demo-venue/shifts/new");

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("button", { name: "Sign in with Google" })).toBeVisible();
});

// Needs the seeded demo venue (`npx prisma db seed`) and signed-in users. CI gets a Postgres
// service, seed and sign-in helper with S1-7 (#23); until then these skip without a DB.
test.describe("with a seeded database", () => {
  test.skip(!process.env.DATABASE_URL, "needs a seeded database (DATABASE_URL)");

  test("manager enters a shift, previews, approves; staff then sees their share (#24)", async ({
    page,
    browser,
  }) => {
    // Sam Server 6h × 1.0 and Ben Busser 4h × 0.5 → weights 6 : 2, so Sam gets 3/4.
    // A fresh total per run keeps this run's share distinguishable from earlier runs.
    const unit = 1000 + Math.floor(Math.random() * 9000);
    const totalCents = 4 * unit;
    const samCents = 3 * unit;
    const benCents = unit;

    await signInAs(page, "manager@example.com");
    await page.goto("/venues/demo-venue/shifts/new");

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
    const staffPage = await staffContext.newPage();
    await signInAs(staffPage, "sam@example.com");
    await staffPage.goto("/dashboard");

    const shares = staffPage.getByRole("table", { name: "Your approved shares" });
    await expect(
      shares
        .getByRole("row")
        .filter({ hasText: "Demo Café" })
        .filter({ hasText: dollars(samCents) }),
    ).toHaveCount(1);
    await staffContext.close();
  });

  test("STAFF cannot open the shift page (#24 AC5)", async ({ page }) => {
    await signInAs(page, "sam@example.com");

    await page.goto("/venues/demo-venue/shifts/new");

    // notFound() runs after Cache Components starts streaming, so the status stays 200:
    // Next renders the not-found UI with noindex instead (see next docs, streaming.md).
    await expect(page.getByText("This page could not be found.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Preview split" })).toHaveCount(0);
  });
});
