// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { findAuditMutations } from "./audit-mutations";

const ROOT = process.cwd();
const SRC = join(ROOT, "src");

/** App source: .ts/.tsx under src/, without tests and the generated Prisma client. */
function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "generated" ? [] : sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

describe("findAuditMutations (#31 AC4)", () => {
  it.each([
    "tx.auditLog.update({ where: { id }, data })",
    "db.auditLog.updateMany({ where: {} })",
    "getPrisma().auditLog.delete({ where: { id } })",
    "tx.auditLog\n  .deleteMany({})",
    "prisma.auditLog.upsert({ where, create, update })",
    'tx.$executeRaw`UPDATE "AuditLog" SET reason = ${r}`',
    'tx.$executeRaw`DELETE FROM "AuditLog" WHERE id = ${id}`',
  ])("flags %s", (code) => {
    expect(findAuditMutations(code)).not.toEqual([]);
  });

  it.each([
    "tx.auditLog.create({ data })",
    "getPrisma().auditLog.findMany({ where: { venueId } })",
    "tx.shift.update({ where: { id }, data })",
  ])("allows %s", (code) => {
    expect(findAuditMutations(code)).toEqual([]);
  });
});

describe("AuditLog is append-only in the app (#31 AC4)", () => {
  it("no app code edits or deletes AuditLog rows", () => {
    const offenders = sourceFiles(SRC).flatMap((path) =>
      findAuditMutations(readFileSync(path, "utf8")).map(
        (snippet) => `${relative(ROOT, path)}: ${snippet}`,
      ),
    );

    expect(offenders).toEqual([]);
  });
});
