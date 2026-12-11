import { expect, test } from "@playwright/test";

test("a signed-out visit to /dashboard lands on the sign-in page (#18)", async ({ page }) => {
  await page.goto("/dashboard");

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1, name: "TipFair" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in with Google" })).toBeVisible();
});

test("a signed-out visitor to an invite link is asked to sign in (#23 AC3)", async ({ page }) => {
  await page.goto(`/invites/${"x".repeat(43)}`);

  await expect(page.getByRole("button", { name: "Sign in with Google to accept" })).toBeVisible();
});
