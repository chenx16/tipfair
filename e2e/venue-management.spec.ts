import { expect, test } from "@playwright/test";
import { addMember, requireTestDatabase, signInAs, uniqueEmail } from "./helpers/session";
import { createVenue } from "./helpers/venue";

test.describe("with a seeded database", () => {
  test.beforeEach(() => requireTestDatabase());

  test("the owner removes a member: the venue leaves their dashboard and the audit log says so", async ({
    page,
    context,
    browser,
    baseURL,
  }) => {
    await signInAs(context, baseURL!, "owner@example.com");
    const venue = await createVenue(page, "Remove Bar");
    const email = uniqueEmail("remove");
    const name = `Remy Removed ${Date.now()}`;
    addMember(venue.id, email, name, "STAFF", "Server");

    const member = await browser.newContext();
    await signInAs(member, baseURL!, email);
    const memberPage = await member.newPage();
    await memberPage.goto("/dashboard");
    await expect(memberPage.getByRole("listitem").filter({ hasText: venue.name })).toBeVisible();

    page.on("dialog", (dialog) => dialog.accept());
    await page.goto(`/venues/${venue.id}/members`);
    await page.getByRole("button", { name: `Remove ${name}` }).click();
    await expect(page.getByRole("table", { name: "Members" })).not.toContainText(name);

    await memberPage.reload();
    await expect(memberPage.getByRole("listitem").filter({ hasText: venue.name })).toHaveCount(0);

    await page.goto(`/venues/${venue.id}/audit`);
    await expect(page.getByText("Member removed")).toBeVisible();
    await member.close();
  });

  test("the owner revokes a pending invite", async ({ page, context, baseURL }) => {
    await signInAs(context, baseURL!, "owner@example.com");
    const venue = await createVenue(page, "Revoke Bar");
    const email = uniqueEmail("revoke");

    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Create invite link" }).click();
    await page.reload();
    const pending = page.getByRole("region", { name: "Pending invites" });
    await expect(pending).toContainText(email);

    page.on("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: `Revoke the invite for ${email}` }).click();
    await expect(pending).toContainText("No pending invites.");
  });

  test("the owner renames, then deletes a venue by typing its name; its pages close", async ({
    page,
    context,
    baseURL,
  }) => {
    await signInAs(context, baseURL!, "owner@example.com");
    const venue = await createVenue(page, "Delete Bar");
    const renamed = `${venue.name} Renamed`;

    await page.goto(`/venues/${venue.id}/settings`);
    await page.getByLabel("Venue name", { exact: true }).fill(renamed);
    await page.getByRole("button", { name: "Rename" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Venue renamed." })).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 1, name: `${renamed} · Pooling settings` }),
    ).toBeVisible();

    await page.getByLabel("Type the venue name to confirm").fill("wrong name");
    await page.getByRole("button", { name: "Delete venue" }).click();
    await expect(page.getByText("Type the venue name exactly to delete it")).toBeVisible();

    await page.getByLabel("Type the venue name to confirm").fill(renamed);
    await page.getByRole("button", { name: "Delete venue" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("listitem").filter({ hasText: renamed })).toHaveCount(0);

    await page.goto(`/venues/${venue.id}/settings`);
    await expect(page.getByRole("heading", { level: 1, name: "Not allowed" })).toBeVisible();
  });
});
