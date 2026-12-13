import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { test, type BrowserContext } from "@playwright/test";

/**
 * Signed-in e2e tests need a database: they add an Auth.js `Session` row for a seeded user and
 * set its cookie, because Google sign-in cannot be automated. CI runs them against a Postgres
 * service container. Locally they skip unless DATABASE_URL is exported in the shell (point it at
 * a local database, never at Neon); the dev server must use the same DATABASE_URL.
 */
export function requireTestDatabase(): void {
  if (process.env.CI && !process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL must be set for signed-in e2e tests in CI");
  }
  test.skip(!process.env.DATABASE_URL, "needs DATABASE_URL (a local test database)");
}

const TSX = join(process.cwd(), "node_modules", ".bin", "tsx");
const DB_TASK = join(process.cwd(), "e2e", "helpers", "db-task.ts");

function dbTask(...args: string[]): string {
  return execFileSync(TSX, [DB_TASK, ...args], { encoding: "utf8" });
}

/** Creates a user with this email (an invitee who has never signed in before). */
export function createUser(email: string, name: string): void {
  dbTask("create-user", email, name);
}

/** Signs the browser context in as the user with this email (database session + cookie). */
export async function signInAs(
  context: BrowserContext,
  baseURL: string,
  email: string,
): Promise<void> {
  const sessionToken = dbTask("create-session", email);
  await context.addCookies([
    {
      name: "authjs.session-token",
      value: sessionToken,
      url: baseURL,
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
}

/**
 * Adds `count` approved shares for a seeded staff member, one per day from Jan 1 of `year`, of
 * `baseCents`, `baseCents + 1`, … cents.
 */
export function createShares(email: string, count: number, year: number, baseCents: number): void {
  dbTask("create-shares", email, String(count), String(year), String(baseCents));
}

/**
 * Adds `email` (created with `name` if new) to the venue with `role`, and for STAFF the job role
 * named `jobRole` from that venue (#78). For test venues the spec created itself.
 */
export function addMember(
  venueId: string,
  email: string,
  name: string,
  role: "OWNER" | "MANAGER" | "STAFF",
  jobRole?: string,
): void {
  dbTask("add-member", venueId, email, name, role, jobRole ?? "-");
}

/** A unique email for one test run, e.g. `e2e-roles-1765...-42@example.com`. */
export function uniqueEmail(tag: string): string {
  return `e2e-${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
}
