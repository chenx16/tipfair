import { expect, type Page } from "@playwright/test";

/**
 * Creates a venue from the dashboard as the signed-in user (who becomes its OWNER) and returns
 * its id. Tests that change venue settings use a venue of their own, because Demo Café is
 * shared by specs that run in parallel (#78).
 */
export async function createVenue(page: Page, tag: string): Promise<{ id: string; name: string }> {
  const name = `${tag} ${Date.now()}-${Math.floor(Math.random() * 1e4)}`;
  await page.goto("/dashboard");
  await page.getByLabel("Venue name").fill(name);
  await page.getByRole("button", { name: "Create venue" }).click();
  // Creating a venue lands on its members page: /venues/<id>/members.
  await expect(page.getByRole("heading", { level: 1, name: `${name} · Members` })).toBeVisible();
  const id = new URL(page.url()).pathname.split("/")[2];
  return { id, name };
}

/** Dollars as the app shows them, from integer cents: 7500 → "$75.00". */
export function dollars(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/**
 * Fills the shift form at /venues/<id>/shifts/new with a total and one row per staff member
 * (picked by their roster label, e.g. "Sam Server · Server"), then previews the split.
 */
export async function previewShift(
  page: Page,
  venueId: string,
  total: string,
  staff: { label: string; hours: string }[],
  date?: string,
): Promise<void> {
  await page.goto(`/venues/${venueId}/shifts/new`);
  if (date) await page.getByLabel("Shift date").fill(date);
  await page.getByLabel("Total tips ($)").fill(total);
  // The form starts with up to two rows (fewer if the roster is smaller); add or remove to match.
  const removeButtons = page.getByRole("button", { name: /^Remove staff \d+$/ });
  await expect(page.getByLabel("Staff 1", { exact: true })).toBeVisible();
  let rows = await removeButtons.count();
  for (; rows < staff.length; rows++) {
    await page.getByRole("button", { name: "Add staff" }).click();
    await expect(removeButtons).toHaveCount(rows + 1);
  }
  for (; rows > staff.length; rows--) {
    await page.getByRole("button", { name: `Remove staff ${rows}` }).click();
    await expect(removeButtons).toHaveCount(rows - 1);
  }
  for (const [i, { label, hours }] of staff.entries()) {
    await page.getByLabel(`Staff ${i + 1}`, { exact: true }).selectOption({ label });
    await page.getByLabel(`Staff ${i + 1} hours`).fill(hours);
  }
  await page.getByRole("button", { name: "Preview split" }).click();
}
