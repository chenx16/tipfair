import { expect, test } from "@playwright/test";
import { requireTestDatabase, signInAs } from "./helpers/session";

// Seeded by `npx prisma db seed` (prisma/seed.ts, src/server/seed/demo-seed.ts).
const DEMO_SETTINGS = "/venues/demo-venue/settings";

test("a signed-out visit to the settings page lands on the sign-in page (#26)", async ({
  page,
}) => {
  await page.goto(DEMO_SETTINGS);

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("button", { name: "Sign in with Google" })).toBeVisible();
});

test.describe("with a seeded database", () => {
  test.beforeEach(() => requireTestDatabase());

  // Uses a venue of its own: changing Demo Café's rule would race with approve-shift.spec.ts,
  // which runs in parallel and expects hours × points.
  test("owner switches the pooling rule and adds a staff role (#26 AC1, AC2, AC3)", async ({
    page,
    context,
    baseURL,
  }) => {
    const venueName = `Rules Bar ${Date.now()}`;
    await signInAs(context, baseURL!, "owner@example.com");
    await page.goto("/dashboard");
    await page.getByLabel("Venue name").fill(venueName);
    await page.getByRole("button", { name: "Create venue" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: `${venueName} · Members` }),
    ).toBeVisible();

    await page.goto("/dashboard");
    await page.getByRole("link", { name: `Pooling settings for ${venueName}` }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: `${venueName} · Pooling settings` }),
    ).toBeVisible();

    const rules = page.getByRole("radiogroup", { name: "Pooling rule" });
    await expect(rules.getByLabel(/Hours × role points/)).toBeChecked();
    await rules.getByLabel(/Hours only/).check();
    await page.getByRole("button", { name: "Save rule" }).click();
    await expect(page.getByText("Rule saved")).toBeVisible();

    await page.getByLabel("New role name").fill("Bartender");
    await page.getByLabel("New role points").fill("0.75");
    await page.getByRole("button", { name: "Add role" }).click();
    await expect(page.getByLabel("Points for Bartender")).toHaveValue("0.75");

    await page.reload();
    await expect(
      page.getByRole("radiogroup", { name: "Pooling rule" }).getByLabel(/Hours only/),
    ).toBeChecked();
    await expect(page.getByLabel("Name of Bartender")).toBeVisible();

    // The shift page names the saved rule (the split itself is unit-tested per rule type).
    const venueId = new URL(page.url()).pathname.split("/")[2];
    await page.goto(`/venues/${venueId}/shifts/new`);
    await expect(page.getByText(/Pooling rule: Hours only/)).toBeVisible();
  });

  test("a MANAGER sees the rule read-only (#26 AC5)", async ({ page, context, baseURL }) => {
    await signInAs(context, baseURL!, "manager@example.com");

    await page.goto(DEMO_SETTINGS);

    await expect(
      page.getByRole("heading", { level: 1, name: "Demo Café · Pooling settings" }),
    ).toBeVisible();
    await expect(page.getByRole("table", { name: "Staff roles" })).toContainText("Busser");
    await expect(page.getByRole("radio")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Save rule" })).toHaveCount(0);
  });

  test("STAFF cannot open the settings page (#26 AC5)", async ({ page, context, baseURL }) => {
    await signInAs(context, baseURL!, "sam@example.com");

    await page.goto(DEMO_SETTINGS);

    await expect(page.getByRole("heading", { level: 1, name: "Not allowed" })).toBeVisible();
    await expect(page.getByRole("radiogroup")).toHaveCount(0);
  });
});
