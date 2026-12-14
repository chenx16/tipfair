// @vitest-environment node
import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const MIGRATIONS_DIR = join(process.cwd(), "prisma/migrations");

function migrationFolders(): string[] {
  if (!existsSync(MIGRATIONS_DIR)) return [];
  return readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

describe("prisma migrations (AC3)", () => {
  it("has an init migration that creates every table", () => {
    const [first] = migrationFolders();
    expect(first).toMatch(/^\d{14}_init$/);

    const sql = readFileSync(join(MIGRATIONS_DIR, first, "migration.sql"), "utf8");
    for (const table of [
      "User",
      "Venue",
      "Membership",
      "StaffRole",
      "PoolingRule",
      "Shift",
      "ShiftEntry",
      "ShiftShare",
      "AuditLog",
    ]) {
      expect(sql).toContain(`CREATE TABLE "${table}"`);
    }
  });

  it("has an auth migration after init that creates Account, Session, VerificationToken (#18)", () => {
    const auth = migrationFolders().find((name) => /^\d{14}_auth$/.test(name));
    expect(auth).toBeDefined();
    expect(auth! > migrationFolders()[0]).toBe(true);

    const sql = readFileSync(join(MIGRATIONS_DIR, auth!, "migration.sql"), "utf8");
    for (const table of ["Account", "Session", "VerificationToken"]) {
      expect(sql).toContain(`CREATE TABLE "${table}"`);
    }
  });

  it("has an invites migration after auth that creates Invite (#23)", () => {
    const folders = migrationFolders();
    const invites = folders.find((name) => /^\d{14}_invites$/.test(name));
    const auth = folders.find((name) => /^\d{14}_auth$/.test(name));
    expect(invites).toBeDefined();
    expect(invites! > auth!).toBe(true);

    const sql = readFileSync(join(MIGRATIONS_DIR, invites!, "migration.sql"), "utf8");
    expect(sql).toContain('CREATE TABLE "Invite"');
    expect(sql).toMatch(/CREATE UNIQUE INDEX "Invite_tokenHash_key"/);
  });

  it("has a staff_role_supervisor migration after invites that adds isSupervisor (#27)", () => {
    const folders = migrationFolders();
    const supervisor = folders.find((name) => /^\d{14}_staff_role_supervisor$/.test(name));
    const invites = folders.find((name) => /^\d{14}_invites$/.test(name));
    expect(supervisor).toBeDefined();
    expect(supervisor! > invites!).toBe(true);

    const sql = readFileSync(join(MIGRATIONS_DIR, supervisor!, "migration.sql"), "utf8");
    expect(sql).toMatch(
      /ALTER TABLE "StaffRole" ADD COLUMN\s+"isSupervisor" BOOLEAN NOT NULL DEFAULT false/,
    );
  });

  it("has a share_leftover_cents migration after staff_role_supervisor that adds leftoverCents (#28 AC5)", () => {
    const folders = migrationFolders();
    const leftover = folders.find((name) => /^\d{14}_share_leftover_cents$/.test(name));
    const supervisor = folders.find((name) => /^\d{14}_staff_role_supervisor$/.test(name));
    expect(leftover).toBeDefined();
    expect(leftover! > supervisor!).toBe(true);

    const sql = readFileSync(join(MIGRATIONS_DIR, leftover!, "migration.sql"), "utf8");
    expect(sql).toMatch(
      /ALTER TABLE "ShiftShare" ADD COLUMN\s+"leftoverCents" INTEGER NOT NULL DEFAULT 0/,
    );
  });

  it("has a shift_rule_type migration after share_leftover_cents that adds a nullable ruleType (#29)", () => {
    const folders = migrationFolders();
    const ruleType = folders.find((name) => /^\d{14}_shift_rule_type$/.test(name));
    const leftover = folders.find((name) => /^\d{14}_share_leftover_cents$/.test(name));
    expect(ruleType).toBeDefined();
    expect(ruleType! > leftover!).toBe(true);

    const sql = readFileSync(join(MIGRATIONS_DIR, ruleType!, "migration.sql"), "utf8");
    expect(sql).toMatch(/ALTER TABLE "Shift" ADD COLUMN\s+"ruleType" "PoolingRuleType";/);
  });

  it("has a rule_set_aside migration after shift_rule_type that adds the set-aside columns (#32)", () => {
    const folders = migrationFolders();
    const setAside = folders.find((name) => /^\d{14}_rule_set_aside$/.test(name));
    const ruleType = folders.find((name) => /^\d{14}_shift_rule_type$/.test(name));
    expect(setAside).toBeDefined();
    expect(setAside! > ruleType!).toBe(true);

    const sql = readFileSync(join(MIGRATIONS_DIR, setAside!, "migration.sql"), "utf8");
    expect(sql).toMatch(/"setAsidePercent" INTEGER/);
    expect(sql).toMatch(/"setAsideStaffRoleId" TEXT/);
    expect(sql).toMatch(/"inSetAside" BOOLEAN NOT NULL DEFAULT false/);
    expect(sql).toMatch(/ON DELETE SET NULL/);
  });

  it("has a shift_approval_key migration after rule_set_aside that adds a unique approvalKey (#46)", () => {
    const folders = migrationFolders();
    const approvalKey = folders.find((name) => /^\d{14}_shift_approval_key$/.test(name));
    const setAside = folders.find((name) => /^\d{14}_rule_set_aside$/.test(name));
    expect(approvalKey).toBeDefined();
    expect(approvalKey! > setAside!).toBe(true);

    const sql = readFileSync(join(MIGRATIONS_DIR, approvalKey!, "migration.sql"), "utf8");
    expect(sql).toMatch(/ALTER TABLE "Shift" ADD COLUMN\s+"approvalKey" TEXT;/);
    expect(sql).toMatch(/CREATE UNIQUE INDEX "Shift_approvalKey_key" ON "Shift"\("approvalKey"\)/);
  });

  it("has a venue_member_archive migration after shift_approval_key that adds Venue.archivedAt and Membership.removedAt", () => {
    const folders = migrationFolders();
    const archive = folders.find((name) => /^\d{14}_venue_member_archive$/.test(name));
    const approvalKey = folders.find((name) => /^\d{14}_shift_approval_key$/.test(name));
    expect(archive).toBeDefined();
    expect(archive! > approvalKey!).toBe(true);

    const sql = readFileSync(join(MIGRATIONS_DIR, archive!, "migration.sql"), "utf8");
    expect(sql).toMatch(/ALTER TABLE "Venue" ADD COLUMN\s+"archivedAt" TIMESTAMP\(3\);/);
    expect(sql).toMatch(/ALTER TABLE "Membership" ADD COLUMN\s+"removedAt" TIMESTAMP\(3\);/);
  });

  it("migration lock file is for postgresql", () => {
    const lockPath = join(MIGRATIONS_DIR, "migration_lock.toml");
    expect(existsSync(lockPath)).toBe(true);
    expect(readFileSync(lockPath, "utf8")).toMatch(/provider = "postgresql"/);
  });
});
