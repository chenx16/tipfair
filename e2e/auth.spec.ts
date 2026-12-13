import { expect, test } from "@playwright/test";
import { requireTestDatabase, signInAs } from "./helpers/session";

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

test("Sign out ends the session: /dashboard goes back to the sign-in page (#78)", async ({
  page,
  context,
  baseURL,
}) => {
  requireTestDatabase();
  await signInAs(context, baseURL!, "sam@example.com");
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  const [session] = (await context.cookies()).filter((c) => c.name === "authjs.session-token");
  expect(session).toBeDefined();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("button", { name: "Sign in with Google" })).toBeVisible();

  // The server revoked the session too: sending the old cookie again does not sign back in.
  await context.addCookies([session]);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("button", { name: "Sign in with Google" })).toBeVisible();
});
