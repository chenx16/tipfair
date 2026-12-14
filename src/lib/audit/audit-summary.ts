/**
 * Plain-language summaries of audit rows (#75). Pure: the names come in from the caller, which
 * looks them up for the venue. No I/O. Each stored shape is checked with Zod; anything
 * unexpected gives null, so the page shows the raw JSON instead of guessing.
 */
import { z } from "zod";
import { formatCents } from "@/lib/money/money";
import { POOLING_RULE_LABELS } from "@/lib/split/pooling-rule";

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

const REMOVED_MEMBER = "removed member";
const REMOVED_ROLE = "removed role";
const cents = z.number().int().nonnegative();

const shiftSnapshot = z.object({
  totalCents: cents,
  entries: z.array(z.object({ membershipId: z.string(), hours: z.number().nonnegative(), cents })),
  // Snapshots written before set-asides existed (#32) have no setAside key: none applied.
  setAside: z.object({ percent: z.number(), cents }).nullable().default(null),
});
const ruleType = z.enum(["HOURS", "POINTS", "HOURS_X_POINTS"]);
const poolingRule = z.object({
  type: ruleType.nullable(),
  setAside: z.object({ staffRoleId: z.string(), percent: z.number() }).nullable().optional(),
});
// Rows written before the supervisor flag existed (#27) have no isSupervisor key: not one.
const staffRole = z.object({
  name: z.string(),
  points: z.number(),
  isSupervisor: z.boolean().default(false),
});
const memberRole = z.object({
  role: z.enum(["OWNER", "MANAGER", "STAFF"]),
  staffRoleId: z.string().nullable(),
});

/** The summary of an audit row, or null if its action or shape is unknown (show raw JSON). */
export function summarizeAudit(input: AuditInput, names: AuditNames): AuditSummary | null {
  switch (input.action) {
    case "shift.corrected":
      return shiftCorrected(input, names);
    case "pooling_rule.changed":
      return poolingRuleChanged(input, names);
    case "staff_role.created":
      return staffRoleCreated(input);
    case "staff_role.updated":
      return staffRoleUpdated(input);
    case "membership.role_changed":
      return memberRoleChanged(input, names);
    case "membership.removed":
      return memberRemoved(input, names);
    case "venue.renamed":
      return venueRenamed(input);
    case "venue.deleted":
      return venueDeleted(input);
    case "invite.revoked":
      return inviteRevoked(input);
    default:
      return null;
  }
}

function shiftCorrected(input: AuditInput, names: AuditNames): AuditSummary | null {
  const before = shiftSnapshot.safeParse(input.before);
  const after = shiftSnapshot.safeParse(input.after);
  if (!before.success || !after.success) return null;
  const date = names.shiftDates[input.entityId];
  const lines: string[] = [];
  pushChange(
    lines,
    "Total tips",
    formatCents(before.data.totalCents),
    formatCents(after.data.totalCents),
  );

  const was = new Map(before.data.entries.map((entry) => [entry.membershipId, entry]));
  const now = new Map(after.data.entries.map((entry) => [entry.membershipId, entry]));
  for (const id of new Set([...was.keys(), ...now.keys()])) {
    const name = names.members[id] ?? REMOVED_MEMBER;
    pushChange(lines, name, staffSide(was.get(id)), staffSide(now.get(id)));
  }
  pushChange(
    lines,
    "Set-aside",
    shiftSetAside(before.data.setAside),
    shiftSetAside(after.data.setAside),
  );
  return { title: "Shift corrected", subject: date ? `Shift on ${date}` : "Shift", lines };
}

function staffSide(entry?: { hours: number; cents: number }): string {
  return entry ? `${entry.hours}h, ${formatCents(entry.cents)}` : "—";
}

function shiftSetAside(setAside: { percent: number; cents: number } | null): string {
  return setAside ? `${setAside.percent}% (${formatCents(setAside.cents)})` : "none";
}

function poolingRuleChanged(input: AuditInput, names: AuditNames): AuditSummary | null {
  const before =
    input.before === null
      ? { success: true as const, data: null }
      : poolingRule.safeParse(input.before);
  const after = poolingRule.safeParse(input.after);
  if (!before.success || !after.success) return null;
  const lines: string[] = [];
  pushChange(lines, "Rule", ruleLabel(before.data?.type ?? null), ruleLabel(after.data.type));
  if (before.data?.setAside !== undefined || after.data.setAside !== undefined) {
    const side = (setAside?: { staffRoleId: string; percent: number } | null): string =>
      setAside
        ? `${setAside.percent}% for ${names.roles[setAside.staffRoleId] ?? REMOVED_ROLE}`
        : "none";
    pushChange(lines, "Set-aside", side(before.data?.setAside), side(after.data.setAside));
  }
  return { title: "Pooling rule changed", subject: "Pooling rule", lines };
}

function ruleLabel(type: z.infer<typeof ruleType> | null): string {
  return type ? POOLING_RULE_LABELS[type].label : "none";
}

function staffRoleCreated(input: AuditInput): AuditSummary | null {
  const after = staffRole.safeParse(input.after);
  if (!after.success) return null;
  const { name, points, isSupervisor } = after.data;
  const line = `New job role: ${name}, ${points.toFixed(2)} points${isSupervisor ? ", supervisor" : ""}`;
  return { title: "Job role added", subject: name, lines: [line] };
}

function staffRoleUpdated(input: AuditInput): AuditSummary | null {
  const before = staffRole.safeParse(input.before);
  const after = staffRole.safeParse(input.after);
  if (!before.success || !after.success) return null;
  const lines: string[] = [];
  pushChange(lines, "Name", before.data.name, after.data.name);
  pushChange(lines, "Points", before.data.points.toFixed(2), after.data.points.toFixed(2));
  pushChange(lines, "Supervisor", yesNo(before.data.isSupervisor), yesNo(after.data.isSupervisor));
  return { title: "Job role updated", subject: after.data.name, lines };
}

function yesNo(value: boolean): string {
  return value ? "yes" : "no";
}

function memberRoleChanged(input: AuditInput, names: AuditNames): AuditSummary | null {
  const before = memberRole.safeParse(input.before);
  const after = memberRole.safeParse(input.after);
  if (!before.success || !after.success) return null;
  const jobRole = (id: string | null): string => (id ? (names.roles[id] ?? REMOVED_ROLE) : "none");
  const lines: string[] = [];
  pushChange(lines, "Role", before.data.role, after.data.role);
  pushChange(lines, "Job role", jobRole(before.data.staffRoleId), jobRole(after.data.staffRoleId));
  return {
    title: "Member role changed",
    subject: names.members[input.entityId] ?? REMOVED_MEMBER,
    lines,
  };
}

function memberRemoved(input: AuditInput, names: AuditNames): AuditSummary | null {
  const before = memberRole.safeParse(input.before);
  if (!before.success) return null;
  const lines = [`Role: ${before.data.role}`];
  if (before.data.staffRoleId) {
    lines.push(`Job role: ${names.roles[before.data.staffRoleId] ?? REMOVED_ROLE}`);
  }
  return {
    title: "Member removed",
    subject: names.members[input.entityId] ?? REMOVED_MEMBER,
    lines,
  };
}

const venueName = z.object({ name: z.string() });

function venueRenamed(input: AuditInput): AuditSummary | null {
  const before = venueName.safeParse(input.before);
  const after = venueName.safeParse(input.after);
  if (!before.success || !after.success) return null;
  return {
    title: "Venue renamed",
    subject: after.data.name,
    lines: [`Name: ${before.data.name} → ${after.data.name}`],
  };
}

function venueDeleted(input: AuditInput): AuditSummary | null {
  const before = venueName.safeParse(input.before);
  if (!before.success) return null;
  return { title: "Venue deleted", subject: before.data.name, lines: [] };
}

const revokedInvite = z.object({ email: z.string(), role: z.enum(["OWNER", "MANAGER", "STAFF"]) });

function inviteRevoked(input: AuditInput): AuditSummary | null {
  const before = revokedInvite.safeParse(input.before);
  if (!before.success) return null;
  return {
    title: "Invite revoked",
    subject: before.data.email,
    lines: [`Role: ${before.data.role}`],
  };
}

/** Adds "label: old → new" when the two differ. */
function pushChange(lines: string[], label: string, before: string, after: string): void {
  if (before !== after) lines.push(`${label}: ${before} → ${after}`);
}
