import { expect, test, type Page } from "@playwright/test";
import { requireTestDatabase, signInAs } from "./helpers/session";

// Seeded by `npx prisma db seed` (prisma/seed.ts, src/server/seed/demo-seed.ts).
const VENUE = "/venues/demo-venue";

function dollars(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/** Approves Sam Server 6h × 1.0 and Ben Busser 4h × 0.5 (weights 6 : 2) for `totalCents`. */
async function approveShift(page: Page, totalCents: number): Promise<void> {
  await page.goto(`${VENUE}/shifts/new`);
  await page.getByLabel("Total tips ($)").fill((totalCents / 100).toFixed(2));
  await page.getByLabel("Staff 1", { exact: true }).selectOption({ label: "Sam Server · Server" });
  await page.getByLabel("Staff 1 hours").fill("6");
  await page.getByLabel("Staff 2", { exact: true }).selectOption({ label: "Ben Busser · Busser" });
  await page.getByLabel("Staff 2 hours").fill("4");
  await page.getByRole("button", { name: "Preview split" }).click();
  await page.getByRole("button", { name: "Approve split" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "Shift approved. Staff can now see their shares.",
  );
}

test("a signed-out visit to the audit log lands on the sign-in page (#31)", async ({ page }) => {
  await page.goto(`${VENUE}/audit`);

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("button", { name: "Sign in with Google" })).toBeVisible();
});

test.describe("with a seeded database", () => {
  test.beforeEach(() => requireTestDatabase());

  test("manager corrects an approved shift; staff see the new share; the audit log records it (#31)", async ({
    page,
    context,
    browser,
    baseURL,
  }) => {
    // Fresh totals per run keep this run's shift and shares distinguishable from earlier runs.
    const unit = 1000 + Math.floor(Math.random() * 9000);
    const totalCents = 4 * unit;
    const correctedCents = 4 * (unit + 1);
    const reason = `e2e recount ${unit}`;

    await signInAs(context, baseURL!, "manager@example.com");
    await approveShift(page, totalCents);

    // AC1: find the shift and correct its total; the split is recalculated (Sam keeps 3/4).
    await page.goto(`${VENUE}/shifts`);
    const row = page
      .getByRole("table", { name: "Approved shifts" })
      .getByRole("row")
      .filter({ hasText: dollars(totalCents) });
    await row.getByRole("link", { name: /^Correct the .* shift$/ }).click();
    await expect(page.getByLabel("Total tips ($)")).toHaveValue((totalCents / 100).toFixed(2));
    await page.getByLabel("Total tips ($)").fill((correctedCents / 100).toFixed(2));
    await page.getByRole("button", { name: "Preview correction" }).click();
    const preview = page.getByRole("table", { name: "Split preview" });
    await expect(preview.getByRole("row", { name: /Sam Server/ })).toContainText(
      dollars(3 * (unit + 1)),
    );
    await page.getByLabel("Reason for the correction").fill(reason);
    await page.getByRole("button", { name: "Save correction" }).click();
    await expect(page.getByRole("status")).toHaveText(
      "Correction saved. Staff now see the new shares.",
    );

    // AC2 + AC3: the manager sees the correction in the audit log, with its reason.
    await page.goto(`${VENUE}/audit`);
    await expect(
      page
        .getByRole("table", { name: "Audit log" })
        .getByRole("row")
        .filter({ hasText: "shift.corrected" })
        .filter({ hasText: reason }),
    ).toHaveCount(1);

    // Staff see the corrected share, and cannot open the audit log or the shifts list.
    const staffContext = await browser.newContext();
    await signInAs(staffContext, baseURL!, "sam@example.com");
    const staffPage = await staffContext.newPage();
    await staffPage.goto("/dashboard");
    await expect(
      staffPage
        .getByRole("table", { name: "Your approved shares" })
        .getByRole("row")
        // Share rows only: each share's breakdown row (#29) repeats the amount, not the venue.
        .filter({ hasText: "Demo Café" })
        .filter({ hasText: dollars(3 * (unit + 1)) }),
    ).toHaveCount(1);

    for (const path of [`${VENUE}/audit`, `${VENUE}/shifts`]) {
      await staffPage.goto(path);
      // notFound() after streaming starts keeps status 200 (see approve-shift.spec.ts).
      await expect(staffPage.getByText("This page could not be found.")).toBeVisible();
      await expect(staffPage.getByRole("table")).toHaveCount(0);
    }
    await staffContext.close();
  });
});
