import { expect, test } from "@playwright/test";
import { createUser, requireTestDatabase, signInAs } from "./helpers/session";

// Seeded by `npx prisma db seed` (prisma/seed.ts, src/server/seed/demo-seed.ts).
const MEMBERS_PAGE = "/venues/demo-venue/members";

test.beforeEach(() => requireTestDatabase());

test("STAFF cannot open the owner's members page (#23 AC5)", async ({ page, context, baseURL }) => {
  await signInAs(context, baseURL!, "sam@example.com");

  await page.goto(MEMBERS_PAGE);

  await expect(page.getByRole("heading", { level: 1, name: "Not allowed" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Invite someone" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Create invite link" })).toHaveCount(0);
  await expect(page.getByText("owner@example.com")).toHaveCount(0);
});

test("STAFF see their venue on the dashboard without a Members link (#23 AC5)", async ({
  page,
  context,
  baseURL,
}) => {
  await signInAs(context, baseURL!, "sam@example.com");

  await page.goto("/dashboard");

  await expect(page.getByRole("listitem").filter({ hasText: "Demo Café" })).toContainText("STAFF");
  await expect(page.getByRole("link", { name: /Members/ })).toHaveCount(0);
});

test("a MANAGER sees the member list but cannot invite or change roles (#23 AC4)", async ({
  page,
  context,
  baseURL,
}) => {
  await signInAs(context, baseURL!, "manager@example.com");

  await page.goto(MEMBERS_PAGE);

  await expect(page.getByRole("heading", { level: 1, name: "Demo Café · Members" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "sam@example.com" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Invite someone" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Save role/ })).toHaveCount(0);
});

test("the owner invites someone, who accepts and joins as STAFF (#23 AC2, AC3)", async ({
  page,
  context,
  browser,
  baseURL,
}) => {
  const email = `e2e-${Date.now()}@example.com`;
  await signInAs(context, baseURL!, "owner@example.com");
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Members of Demo Café" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Demo Café · Members" })).toBeVisible();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Role", { exact: true }).selectOption("STAFF");
  await page.getByLabel("Job role (staff only)").selectOption({ label: "Busser" });
  await page.getByRole("button", { name: "Create invite link" }).click();
  const link = await page.getByRole("textbox", { name: "Invite link" }).inputValue();
  expect(link).toMatch(/\/invites\/[A-Za-z0-9_-]{43}$/);

  createUser(email, "Ivy Invitee");
  const invitee = await browser.newContext();
  await signInAs(invitee, baseURL!, email);
  const inviteePage = await invitee.newPage();
  await inviteePage.goto(link);
  await expect(
    inviteePage.getByRole("heading", { level: 1, name: "Join Demo Café" }),
  ).toBeVisible();
  await expect(inviteePage.getByText("You are invited as STAFF")).toBeVisible();
  await inviteePage.getByRole("button", { name: "Accept invite" }).click();

  await expect(inviteePage).toHaveURL(/\/dashboard$/);
  await expect(inviteePage.getByRole("listitem").filter({ hasText: "Demo Café" })).toContainText(
    "STAFF",
  );

  await inviteePage.goto(link);
  await expect(inviteePage.getByText("This invite has already been used.")).toBeVisible();
  await invitee.close();
});

test("a signed-out visitor to an invite link is asked to sign in (#23 AC3)", async ({ page }) => {
  await page.goto(`/invites/${"x".repeat(43)}`);

  await expect(page.getByRole("button", { name: "Sign in with Google to accept" })).toBeVisible();
});
