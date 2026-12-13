import { summarizeAudit, type AuditNames, type AuditSummary } from "@/lib/audit/audit-summary";
import { requireRole } from "../auth/require-role";
import { getPrisma } from "../prisma";

/** Who may read a venue's audit log. An exact list: see requireRole. */
export const AUDIT_LOG_ROLES = ["OWNER", "MANAGER"] as const;

/** One audit row as the audit page shows it. */
export interface AuditEntry {
  id: string;
  /** ISO timestamp (UTC). */
  at: string;
  /** The actor's name, else their email. */
  who: string;
  action: string;
  entityType: string;
  entityId: string;
  /** JSON text of the before/after values, or null. */
  before: string | null;
  after: string | null;
  reason: string | null;
  /** The plain-language summary (#75), or null to show the raw JSON. */
  summary: AuditSummary | null;
}

/** How many rows the audit page shows. */
export const AUDIT_LOG_LIMIT = 100;

/**
 * The venue's audit log, newest first. OWNER or MANAGER only; read-only (#31). Each row gets a
 * plain-language summary (#75), with member, job-role and shift names looked up in this venue
 * only: an id from anywhere else is not found and shows as removed.
 */
export async function listAuditLog(venueId: string): Promise<AuditEntry[]> {
  const membership = await requireRole(venueId, AUDIT_LOG_ROLES);
  const rows = await getPrisma().auditLog.findMany({
    where: { venueId: membership.venueId },
    select: {
      id: true,
      createdAt: true,
      action: true,
      entityType: true,
      entityId: true,
      before: true,
      after: true,
      reason: true,
      actor: { select: { name: true, email: true } },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: AUDIT_LOG_LIMIT,
  });
  const names = await lookUpNames(membership.venueId, rows);
  return rows.map((row) => ({
    id: row.id,
    at: row.createdAt.toISOString(),
    who: row.actor.name ?? row.actor.email,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    before: jsonText(row.before),
    after: jsonText(row.after),
    reason: row.reason,
    summary: summarizeAudit(row, names),
  }));
}

interface StoredRow {
  action: string;
  entityId: string;
  before: unknown;
  after: unknown;
}

/** Names for the member, job-role and shift ids the rows mention, from this venue only. */
async function lookUpNames(venueId: string, rows: StoredRow[]): Promise<AuditNames> {
  const ids = referencedIds(rows);
  const prisma = getPrisma();
  const [members, roles, shifts] = await Promise.all([
    ids.members.length === 0
      ? []
      : prisma.membership.findMany({
          where: { id: { in: ids.members }, venueId },
          select: { id: true, user: { select: { name: true, email: true } } },
        }),
    ids.roles.length === 0
      ? []
      : prisma.staffRole.findMany({
          where: { id: { in: ids.roles }, venueId },
          select: { id: true, name: true },
        }),
    ids.shifts.length === 0
      ? []
      : prisma.shift.findMany({
          where: { id: { in: ids.shifts }, venueId },
          select: { id: true, date: true },
        }),
  ]);
  return {
    members: Object.fromEntries(members.map((m) => [m.id, m.user.name ?? m.user.email])),
    roles: Object.fromEntries(roles.map((r) => [r.id, r.name])),
    shiftDates: Object.fromEntries(shifts.map((s) => [s.id, s.date.toISOString().slice(0, 10)])),
  };
}

/** The ids the rows mention, read defensively from the stored JSON. */
function referencedIds(rows: StoredRow[]): {
  members: string[];
  roles: string[];
  shifts: string[];
} {
  const members = new Set<string>();
  const roles = new Set<string>();
  const shifts = new Set<string>();
  for (const row of rows) {
    const values = [row.before, row.after];
    if (row.action === "shift.corrected") {
      shifts.add(row.entityId);
      for (const value of values) {
        const entries = field(value, "entries");
        if (!Array.isArray(entries)) continue;
        for (const entry of entries) addString(members, field(entry, "membershipId"));
      }
    } else if (row.action === "membership.role_changed") {
      members.add(row.entityId);
      for (const value of values) addString(roles, field(value, "staffRoleId"));
    } else if (row.action === "pooling_rule.changed") {
      for (const value of values) addString(roles, field(field(value, "setAside"), "staffRoleId"));
    }
  }
  return { members: [...members], roles: [...roles], shifts: [...shifts] };
}

function field(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

function addString(set: Set<string>, value: unknown): void {
  if (typeof value === "string") set.add(value);
}

/** JSON text for display (React escapes it), or null for a missing value. */
function jsonText(value: unknown): string | null {
  return value === null || value === undefined ? null : JSON.stringify(value);
}
