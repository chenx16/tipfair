import { expect, test } from "@playwright/test";
import { requireTestDatabase, signInAs } from "./helpers/session";
import { createVenue } from "./helpers/venue";

test.describe("with a seeded database", () => {
  test.beforeEach(() => requireTestDatabase());

  test("a signed-in user creates a venue and becomes its OWNER, with default roles and rule (#78)", async ({
    page,
    context,
    baseURL,
  }) => {
    await signInAs(context, baseURL!, "owner@example.com");

    const venue = await createVenue(page, "Setup Cafe");

    await page.goto("/dashboard");
    await expect(page.getByRole("listitem").filter({ hasText: venue.name })).toContainText("OWNER");

    await page.getByRole("link", { name: `Pooling settings for ${venue.name}` }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: `${venue.name} · Pooling settings` }),
    ).toBeVisible();
    await expect(
      page.getByRole("radiogroup", { name: "Pooling rule" }).getByLabel(/Hours × role points/),
    ).toBeChecked();
    await expect(page.getByLabel("Points for Server")).toHaveValue(/^1(\.0+)?$/);
    await expect(page.getByLabel("Points for Busser")).toHaveValue(/^0?\.50?$/);
  });
});
