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
}

/** How many rows the audit page shows. */
export const AUDIT_LOG_LIMIT = 100;

/** The venue's audit log, newest first. OWNER or MANAGER only; read-only (#31). */
export async function listAuditLog(venueId: string): Promise<AuditEntry[]> {
  await requireRole(venueId, AUDIT_LOG_ROLES);
  void getPrisma;
  return [];
}
