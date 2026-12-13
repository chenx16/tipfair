import { expect, test } from "@playwright/test";
import { addMember, requireTestDatabase, signInAs, uniqueEmail } from "./helpers/session";
import { createVenue } from "./helpers/venue";

test.describe("with a seeded database", () => {
  test.beforeEach(() => requireTestDatabase());

  test("the owner switches a member STAFF → MANAGER and back; access and the audit log follow (#78)", async ({
    page,
    context,
    browser,
    baseURL,
  }) => {
    await signInAs(context, baseURL!, "owner@example.com");
    const venue = await createVenue(page, "Roles Bar");
    const email = uniqueEmail("roles");
    const name = `Rory Roles ${Date.now()}`;
    addMember(venue.id, email, name, "STAFF", "Server");

    // As STAFF, the member cannot open the shift page.
    const member = await browser.newContext();
    await signInAs(member, baseURL!, email);
    const memberPage = await member.newPage();
    await memberPage.goto(`/venues/${venue.id}/shifts/new`);
    await expect(memberPage.getByText("This page could not be found.")).toBeVisible();

    // While STAFF they are in the staff picker.
    await page.goto(`/venues/${venue.id}/shifts/new`);
    await expect(
      page.getByLabel("Staff 1", { exact: true }).getByRole("option", { name: name }),
    ).toHaveCount(1);

    // The owner promotes them to MANAGER.
    await page.goto(`/venues/${venue.id}/members`);
    await page.getByLabel(`Role for ${name}`, { exact: true }).selectOption("MANAGER");
    await page.getByRole("button", { name: `Save role for ${name}` }).click();
    await expect(page.getByText("Saved")).toBeVisible();

    // Now they can open the shift page, and a MANAGER is never offered as staff.
    await memberPage.goto(`/venues/${venue.id}/shifts/new`);
    await expect(
      memberPage.getByRole("heading", { level: 1, name: /Enter a shift/ }),
    ).toBeVisible();
    await expect(
      memberPage.getByLabel("Staff 1", { exact: true }).getByRole("option", { name: name }),
    ).toHaveCount(0);

    // Back to STAFF: the shift page is closed again.
    await page.reload();
    await page.getByLabel(`Role for ${name}`, { exact: true }).selectOption("STAFF");
    await page
      .getByLabel(`Job role for ${name}`, { exact: true })
      .selectOption({ label: "Server" });
    await page.getByRole("button", { name: `Save role for ${name}` }).click();
    await expect(page.getByText("Saved")).toBeVisible();
    await memberPage.goto(`/venues/${venue.id}/shifts/new`);
    await expect(memberPage.getByText("This page could not be found.")).toBeVisible();

    // Both changes are in the audit log, in plain words (#75).
    await page.goto(`/venues/${venue.id}/audit`);
    const changes = page
      .getByRole("table", { name: "Audit log" })
      .getByRole("row")
      .filter({ hasText: "Member role changed" })
      .filter({ hasText: name });
    await expect(changes).toHaveCount(2);
    await expect(changes.first()).toContainText("Role: MANAGER → STAFF");
    await expect(changes.last()).toContainText("Role: STAFF → MANAGER");
    await member.close();
  });
});
