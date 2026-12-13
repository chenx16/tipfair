import { expect, test } from "@playwright/test";
import {
  addMember,
  createUser,
  requireTestDatabase,
  signInAs,
  uniqueEmail,
} from "./helpers/session";
import { createVenue, previewShift } from "./helpers/venue";

test.describe("with a seeded database", () => {
  test.beforeEach(() => requireTestDatabase());

  test("tip history: nothing yet, then one row per venue by week and by month (#78, #30, #70)", async ({
    page,
    context,
    browser,
    baseURL,
  }) => {
    await signInAs(context, baseURL!, "owner@example.com");
    const venue = await createVenue(page, "History Bar");
    const email = uniqueEmail("history");
    const name = `Hal History ${Date.now()}`;
    addMember(venue.id, email, name, "STAFF", "Server");

    const staff = await browser.newContext();
    await signInAs(staff, baseURL!, email);
    const staffPage = await staff.newPage();
    await staffPage.goto("/dashboard");
    await expect(staffPage.getByText("No tips yet.")).toBeVisible();

    // One approved shift today (the form's default date).
    await previewShift(page, venue.id, "42.00", [{ label: `${name} · Server`, hours: "5" }]);
    await page.getByRole("button", { name: "Approve split" }).click();
    await expect(page.getByRole("status")).toHaveText(
      "Shift approved. Staff can now see their shares.",
    );

    await staffPage.reload();
    const weekly = staffPage.getByRole("table", { name: "Tip history by week" });
    await expect(weekly.getByRole("row")).toHaveCount(2); // header + one week
    await expect(weekly.getByRole("row").nth(1)).toContainText(venue.name);
    await expect(weekly.getByRole("row").nth(1)).toContainText("$42.00");

    await staffPage.getByRole("button", { name: "Monthly" }).click();
    const monthly = staffPage.getByRole("table", { name: "Tip history by month" });
    await expect(monthly.getByRole("row")).toHaveCount(2);
    await expect(monthly.getByRole("row").nth(1)).toContainText(venue.name);
    await expect(monthly.getByRole("row").nth(1)).toContainText("$42.00");
    await staff.close();
  });

  test("the audit log shows rule and job-role changes in plain words, with the raw data (#78, #75)", async ({
    page,
    context,
    baseURL,
  }) => {
    await signInAs(context, baseURL!, "owner@example.com");
    const venue = await createVenue(page, "Audit Bar");

    await page.goto(`/venues/${venue.id}/settings`);
    await page
      .getByRole("radiogroup", { name: "Pooling rule" })
      .getByLabel(/Hours only/)
      .check();
    await page.getByRole("button", { name: "Save rule" }).click();
    await expect(page.getByText("Rule saved")).toBeVisible();
    await page.getByLabel("Points for Busser").fill("0.75");
    await page.getByRole("button", { name: "Save Busser" }).click();
    await expect(page.getByText("Saved")).toBeVisible();

    await page.goto(`/venues/${venue.id}/audit`);
    const log = page.getByRole("table", { name: "Audit log" });
    const rule = log.getByRole("row").filter({ hasText: "Pooling rule changed" });
    await expect(rule).toContainText("Rule: Hours × role points → Hours only");
    const role = log.getByRole("row").filter({ hasText: "Job role updated" });
    await expect(role).toContainText("Busser");
    await expect(role).toContainText("Points: 0.50 → 0.75");

    await role.getByText("Raw data").click();
    await expect(role).toContainText('"points":0.75');
  });

  test("a manager of one venue cannot open another venue's pages (#78)", async ({
    page,
    context,
    browser,
    baseURL,
  }) => {
    // The owner's new venue; Demo Café's manager is not a member of it.
    await signInAs(context, baseURL!, "owner@example.com");
    const venue = await createVenue(page, "Private Bar");

    const manager = await browser.newContext();
    await signInAs(manager, baseURL!, "manager@example.com");
    const managerPage = await manager.newPage();
    for (const path of ["members", "settings"]) {
      await managerPage.goto(`/venues/${venue.id}/${path}`);
      await expect(
        managerPage.getByRole("heading", { level: 1, name: "Not allowed" }),
      ).toBeVisible();
      await expect(managerPage.getByText(venue.name)).toHaveCount(0);
    }
    for (const path of ["shifts", "shifts/new", "audit", "settings/builder"]) {
      await managerPage.goto(`/venues/${venue.id}/${path}`);
      await expect(managerPage.getByText("This page could not be found.")).toBeVisible();
      await expect(managerPage.getByText(venue.name)).toHaveCount(0);
    }
    await manager.close();
  });

  test("a staff member sees only their own shares, never a coworker's (#78)", async ({
    page,
    context,
    browser,
    baseURL,
  }) => {
    await signInAs(context, baseURL!, "owner@example.com");
    const venue = await createVenue(page, "Own Bar");
    const stamp = Date.now();
    const amy = { email: uniqueEmail("amy"), name: `Amy Own ${stamp}` };
    const bob = { email: uniqueEmail("bob"), name: `Bob Own ${stamp}` };
    addMember(venue.id, amy.email, amy.name, "STAFF", "Server");
    addMember(venue.id, bob.email, bob.name, "STAFF", "Busser");

    // Amy 6h × 1.0 and Bob 4h × 0.5 on $100 → $75.00 and $25.00.
    await previewShift(page, venue.id, "100.00", [
      { label: `${amy.name} · Server`, hours: "6" },
      { label: `${bob.name} · Busser`, hours: "4" },
    ]);
    await page.getByRole("button", { name: "Approve split" }).click();
    await expect(page.getByRole("status")).toHaveText(
      "Shift approved. Staff can now see their shares.",
    );

    const staff = await browser.newContext();
    await signInAs(staff, baseURL!, amy.email);
    const staffPage = await staff.newPage();
    await staffPage.goto("/dashboard");
    const shares = staffPage.getByRole("table", { name: "Your approved shares" });
    await expect(shares.getByRole("row").filter({ hasText: venue.name })).toHaveCount(1);
    await expect(shares).toContainText("$75.00");
    await expect(shares).not.toContainText("$25.00");
    await expect(staffPage.getByText(bob.name)).toHaveCount(0);
    await staff.close();
  });

  test("an invite opened by a different email is refused (#78, #23)", async ({
    page,
    context,
    browser,
    baseURL,
  }) => {
    await signInAs(context, baseURL!, "owner@example.com");
    const venue = await createVenue(page, "Invite Bar");
    await page.goto(`/venues/${venue.id}/members`);
    await page.getByLabel("Email", { exact: true }).fill(uniqueEmail("invited"));
    await page.getByLabel("Role", { exact: true }).selectOption("STAFF");
    await page.getByRole("button", { name: "Create invite link" }).click();
    const link = await page.getByRole("textbox", { name: "Invite link" }).inputValue();

    const otherEmail = uniqueEmail("other");
    createUser(otherEmail, "Otto Other");
    const other = await browser.newContext();
    await signInAs(other, baseURL!, otherEmail);
    const otherPage = await other.newPage();
    await otherPage.goto(link);
    const accept = otherPage.getByRole("button", { name: "Accept invite" });
    if (await accept.isVisible()) await accept.click();
    await expect(
      otherPage.getByText(
        "This invite was sent to a different email. Sign in with the invited Google account.",
      ),
    ).toBeVisible();

    await otherPage.goto("/dashboard");
    await expect(otherPage.getByRole("listitem").filter({ hasText: venue.name })).toHaveCount(0);
    await other.close();
  });
});
