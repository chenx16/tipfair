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

  // Its own venue too: a set-aside on Demo Café would change approve-shift.spec.ts's split.
  test("owner builds a rule from a template and sentences, previews it and approves it (#32)", async ({
    page,
    context,
    baseURL,
  }) => {
    const venueName = `Builder Bar ${Date.now()}`;
    await signInAs(context, baseURL!, "owner@example.com");
    await page.goto("/dashboard");
    await page.getByLabel("Venue name").fill(venueName);
    await page.getByRole("button", { name: "Create venue" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: `${venueName} · Members` }),
    ).toBeVisible();
    await page.goto("/dashboard");
    await page.getByRole("link", { name: `Pooling settings for ${venueName}` }).click();
    await page.getByRole("link", { name: "Open the rule builder" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: `${venueName} · Rule builder` }),
    ).toBeVisible();

    // AC1 + AC3: a template changes the live preview (hours × points 6 of 15 → hours only 6 of 20).
    const preview = page.getByRole("table", { name: "Sample shift preview" });
    await expect(preview.getByRole("row", { name: /Server 1/ })).toContainText("$160.00");
    await page.getByRole("button", { name: "Split by hours" }).click();
    await expect(preview.getByRole("row", { name: /Server 1/ })).toContainText("$120.00");

    // AC2 + AC3: a set-aside sentence; the preview shows its share.
    await page.getByRole("button", { name: "Add a set-aside sentence" }).click();
    await page.getByLabel("Sentence 1 role").selectOption({ label: "Busser" });
    await page.getByLabel("Sentence 1 percent").fill("10");
    await expect(page.getByText("Busser keeps 10% of the sample tips ($40.00).")).toBeVisible();

    // AC4: nothing is saved until Approve.
    await page.goto(new URL("../settings", page.url()).pathname);
    await expect(
      page.getByText("No set-aside: the whole pool is split by the rule."),
    ).toBeVisible();
    await page.goBack();
    await page.getByRole("button", { name: "Split by hours" }).click();
    await page.getByRole("button", { name: "Add a set-aside sentence" }).click();
    await page.getByLabel("Sentence 1 role").selectOption({ label: "Busser" });
    await page.getByLabel("Sentence 1 percent").fill("10");
    await page.getByRole("button", { name: "Approve and save rule" }).click();
    await expect(page.getByRole("status")).toHaveText(
      "Rule saved. Shifts previewed from now on use it.",
    );

    await page.goto(new URL("../settings", page.url()).pathname);
    await expect(page.getByText("Busser keeps 10% of each shift's tips.")).toBeVisible();
    await expect(
      page.getByRole("radiogroup", { name: "Pooling rule" }).getByLabel(/Hours only/),
    ).toBeChecked();
  });

  test("only the owner can open the rule builder (#32)", async ({
    page,
    context,
    browser,
    baseURL,
  }) => {
    await signInAs(context, baseURL!, "manager@example.com");
    await page.goto(`${DEMO_SETTINGS}/builder`);
    await expect(page.getByText("This page could not be found.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Approve and save rule" })).toHaveCount(0);

    const staffContext = await browser.newContext();
    await signInAs(staffContext, baseURL!, "sam@example.com");
    const staffPage = await staffContext.newPage();
    await staffPage.goto(`${DEMO_SETTINGS}/builder`);
    await expect(staffPage.getByText("This page could not be found.")).toBeVisible();
    await staffContext.close();
  });
});
