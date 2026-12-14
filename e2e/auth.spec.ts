import { expect, test } from "@playwright/test";
import { requireTestDatabase, signInAs } from "./helpers/session";

const MEMBERS_PAGE = "/venues/demo-venue/members";

test("a signed-out visit to /dashboard lands on the sign-in page (#18)", async ({ page }) => {
  await page.goto("/dashboard");

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1, name: "TipFair" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in with Google" })).toBeVisible();
});

test("signed out, the header has My dashboard but no Sign out (#105)", async ({ page }) => {
  await page.goto("/privacy");

  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link", { name: "My dashboard" })).toBeVisible();
  await expect(nav.getByRole("button", { name: "Sign out" })).toHaveCount(0);
});

test("signed in, the header shows Sign out on a venue page and a legal page (#105)", async ({
  page,
  context,
  baseURL,
}) => {
  requireTestDatabase();
  await signInAs(context, baseURL!, "manager@example.com");
  await page.goto(MEMBERS_PAGE);
  await expect(page.getByRole("heading", { level: 1, name: "Demo Café · Members" })).toBeVisible();

  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link", { name: "My dashboard" })).toBeVisible();
  await expect(nav.getByRole("button", { name: "Sign out" })).toBeVisible();

  await page.goto("/privacy");
  await expect(nav.getByRole("button", { name: "Sign out" })).toBeVisible();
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

  // #105: Sign out lives in the site header, next to "My dashboard", not in the page body.
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(page.getByRole("main").getByRole("button", { name: "Sign out" })).toHaveCount(0);
  await nav.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(nav.getByRole("button", { name: "Sign out" })).toHaveCount(0);

  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("button", { name: "Sign in with Google" })).toBeVisible();

  // The server revoked the session too: sending the old cookie again does not sign back in.
  await context.addCookies([session]);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("button", { name: "Sign in with Google" })).toBeVisible();
});
