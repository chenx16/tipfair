/**
 * Plain-language summaries of audit rows (#75). Pure: the names come in from the caller, which
 * looks them up for the venue. No I/O.
 */

/** Names for the ids an audit row may hold, all from the row's own venue. */
export interface AuditNames {
  /** Membership id → the member's name (or email). */
  members: Record<string, string>;
  /** Job role (StaffRole) id → its name. */
  roles: Record<string, string>;
  /** Shift id → its date, YYYY-MM-DD. */
  shiftDates: Record<string, string>;
}

/** One audit row as stored. */
export interface AuditInput {
  action: string;
  entityId: string;
  before: unknown;
  after: unknown;
}

/** A readable audit row: what happened, to what, and one line per change. */
export interface AuditSummary {
  /** e.g. "Shift corrected". */
  title: string;
  /** e.g. "Shift on 2026-12-12". */
  subject: string;
  /** e.g. "Total tips: $106.92 → $106.96". */
  lines: string[];
}

/** The summary of an audit row, or null if its action or shape is unknown (show raw JSON). */
export function summarizeAudit(input: AuditInput, names: AuditNames): AuditSummary | null {
  void input;
  void names;
  return null;
}
