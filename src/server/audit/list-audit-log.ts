import type { AuditSummary } from "@/lib/audit/audit-summary";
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

/** The venue's audit log, newest first. OWNER or MANAGER only; read-only (#31). */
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
    summary: null,
  }));
}

/** JSON text for display (React escapes it), or null for a missing value. */
function jsonText(value: unknown): string | null {
  return value === null || value === undefined ? null : JSON.stringify(value);
}
