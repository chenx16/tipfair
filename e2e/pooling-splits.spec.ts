import { expect, test, type Page } from "@playwright/test";
import { addMember, requireTestDatabase, signInAs, uniqueEmail } from "./helpers/session";
import { createVenue, previewShift } from "./helpers/venue";

// Every test here changes a venue's rule or roles, so each uses a venue of its own (#78).

/** A fresh member of the venue, returned with their label in the staff picker. */
function member(venueId: string, name: string, jobRole: "Server" | "Busser") {
  const email = uniqueEmail(name.toLowerCase().replaceAll(" ", "-"));
  const fullName = `${name} ${Date.now()}`;
  addMember(venueId, email, fullName, "STAFF", jobRole);
  return { email, name: fullName, label: `${fullName} · ${jobRole}` };
}

async function saveRule(page: Page, venueId: string, rule: RegExp): Promise<void> {
  await page.goto(`/venues/${venueId}/settings`);
  await page.getByRole("radiogroup", { name: "Pooling rule" }).getByLabel(rule).check();
  await page.getByRole("button", { name: "Save rule" }).click();
  await expect(page.getByText("Rule saved")).toBeVisible();
}

function previewRow(page: Page, name: string) {
  return page
    .getByRole("table", { name: "Split preview" })
    .getByRole("row", { name: new RegExp(name) });
}

test.describe("with a seeded database", () => {
  test.beforeEach(() => requireTestDatabase());

  test("each pooling rule changes the split, and the shares always add up to the total (#78)", async ({
    page,
    context,
    baseURL,
  }) => {
    await signInAs(context, baseURL!, "owner@example.com");
    const venue = await createVenue(page, "Split Bar");
    const server = member(venue.id, "Sid Server", "Server");
    const busser = member(venue.id, "Bea Busser", "Busser");
    const staff = [
      { label: server.label, hours: "6" },
      { label: busser.label, hours: "4" },
    ];

    // Hours × role points (the default): weights 6 × 1.0 and 4 × 0.5 → 6 : 2.
    await previewShift(page, venue.id, "100.00", staff);
    await expect(previewRow(page, server.name)).toContainText("$75.00");
    await expect(previewRow(page, busser.name)).toContainText("$25.00");

    // Hours only: 6 : 4.
    await saveRule(page, venue.id, /Hours only/);
    await previewShift(page, venue.id, "100.00", staff);
    await expect(previewRow(page, server.name)).toContainText("$60.00");
    await expect(previewRow(page, busser.name)).toContainText("$40.00");

    // Role points only: 1.0 : 0.5; the leftover cent goes to the larger remainder (the server).
    await saveRule(page, venue.id, /Role points only/);
    await previewShift(page, venue.id, "100.00", staff);
    await expect(previewRow(page, server.name)).toContainText("$66.67");
    await expect(previewRow(page, busser.name)).toContainText("$33.33");
  });

  test("a supervisor gets no share: the picker drops them and a stale preview is refused (#78, #27)", async ({
    page,
    context,
    browser,
    baseURL,
  }) => {
    await signInAs(context, baseURL!, "owner@example.com");
    const venue = await createVenue(page, "Lead Bar");
    const server = member(venue.id, "Sal Server", "Server");
    const busser = member(venue.id, "Bo Busser", "Busser");

    // A manager previews a shift with the busser in it.
    const managerEmail = uniqueEmail("lead-mgr");
    addMember(venue.id, managerEmail, `Mia Manager ${Date.now()}`, "MANAGER");
    const manager = await browser.newContext();
    await signInAs(manager, baseURL!, managerEmail);
    const managerPage = await manager.newPage();
    await previewShift(managerPage, venue.id, "100.00", [
      { label: server.label, hours: "6" },
      { label: busser.label, hours: "4" },
    ]);
    await expect(previewRow(managerPage, busser.name)).toContainText("$25.00");
    // No manager or owner is ever offered as staff.
    const picker = managerPage.getByLabel("Staff 1", { exact: true });
    await expect(picker.getByRole("option", { name: /Mia Manager|Olivia Owner/ })).toHaveCount(0);

    // Meanwhile the owner marks Busser as a supervisor role.
    await page.goto(`/venues/${venue.id}/settings`);
    await page.getByLabel("Busser is a supervisor (no tip share)").check();
    await page.getByRole("button", { name: "Save Busser" }).click();
    await expect(page.getByText("Saved")).toBeVisible();

    // Approving the old preview is refused with a clear message, and nothing is saved.
    await managerPage.getByRole("button", { name: "Approve split" }).click();
    await expect(
      managerPage
        .getByRole("alert")
        .filter({
          hasText: "Managers, owners and supervisors can't receive a share of the tip pool",
        }),
    ).toBeVisible();
    // A new shift no longer offers the busser at all.
    await managerPage.goto(`/venues/${venue.id}/shifts/new`);
    await expect(
      managerPage.getByLabel("Staff 1", { exact: true }).getByRole("option", { name: busser.name }),
    ).toHaveCount(0);
    await manager.close();
  });

  test("$100 across three equal shares is 3334/3333/3333, and the extra cent is explained (#78, #28)", async ({
    page,
    context,
    browser,
    baseURL,
  }) => {
    await signInAs(context, baseURL!, "owner@example.com");
    const venue = await createVenue(page, "Cent Bar");
    const servers = [
      member(venue.id, "Ann Server", "Server"),
      member(venue.id, "Ben Server", "Server"),
      member(venue.id, "Cy Server", "Server"),
    ];

    await previewShift(
      page,
      venue.id,
      "100.00",
      servers.map(({ label }) => ({ label, hours: "1" })),
    );
    const preview = page.getByRole("table", { name: "Split preview" });
    await expect(preview.getByRole("row").filter({ hasText: "$33.34" })).toHaveCount(1);
    await expect(preview.getByRole("row").filter({ hasText: "$33.33" })).toHaveCount(2);

    const extraRow = await preview.getByRole("row").filter({ hasText: "$33.34" }).textContent();
    const withExtraCent = servers.find(({ name }) => extraRow?.includes(name))!;
    expect(withExtraCent).toBeDefined();

    await page.getByRole("button", { name: "Approve split" }).click();
    await expect(page.getByRole("status")).toHaveText(
      "Shift approved. Staff can now see their shares.",
    );

    // The member who got the extra cent sees it marked, with the rule that gave it to them.
    const staff = await browser.newContext();
    await signInAs(staff, baseURL!, withExtraCent.email);
    const staffPage = await staff.newPage();
    await staffPage.goto("/dashboard");
    const shares = staffPage.getByRole("table", { name: "Your approved shares" });
    await expect(shares).toContainText("$33.34");
    await expect(shares).toContainText("+1¢ leftover");
    await expect(
      staffPage.getByText(/Each leftover cent goes to the share with the largest remainder/),
    ).toBeVisible();
    await staff.close();
  });

  test("a set-aside rule pays the busser group first, and their breakdown says so (#78, #32)", async ({
    page,
    context,
    browser,
    baseURL,
  }) => {
    await signInAs(context, baseURL!, "owner@example.com");
    const venue = await createVenue(page, "Aside Bar");
    const server = member(venue.id, "Sue Server", "Server");
    const busser = member(venue.id, "Bud Busser", "Busser");

    // Hours only, with 10% of each shift's tips set aside for Busser (rule builder).
    await page.goto(`/venues/${venue.id}/settings/builder`);
    await page.getByRole("button", { name: "Split by hours" }).click();
    await page.getByRole("button", { name: "Add a set-aside sentence" }).click();
    await page.getByLabel("Sentence 1 role").selectOption({ label: "Busser" });
    await page.getByLabel("Sentence 1 percent").fill("10");
    await page.getByRole("button", { name: "Approve and save rule" }).click();
    await expect(page.getByRole("status")).toHaveText(
      "Rule saved. Shifts previewed from now on use it.",
    );

    // $100: the busser group keeps $10; the other $90 is split by hours among everyone else.
    await previewShift(page, venue.id, "100.00", [
      { label: server.label, hours: "6" },
      { label: busser.label, hours: "4" },
    ]);
    await expect(previewRow(page, server.name)).toContainText("$90.00");
    await expect(previewRow(page, busser.name)).toContainText("$10.00");
    await page.getByRole("button", { name: "Approve split" }).click();
    await expect(page.getByRole("status")).toHaveText(
      "Shift approved. Staff can now see their shares.",
    );

    const staff = await browser.newContext();
    await signInAs(staff, baseURL!, busser.email);
    const staffPage = await staff.newPage();
    await staffPage.goto("/dashboard");
    const shares = staffPage.getByRole("table", { name: "Your approved shares" });
    await expect(shares).toContainText("$10.00");
    await shares.getByText("Breakdown", { exact: true }).first().click();
    await expect(shares).toContainText("10% of this shift's tips was set aside for");
    await staff.close();
  });
});
