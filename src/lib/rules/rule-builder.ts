/**
 * Rule builder (#32): templates and plain-language sentence blocks that convert to a venue's
 * rule settings (rule type, job-role points, set-aside), and a preview on a sample shift.
 * Deterministic and pure: no AI, no I/O. Nothing here saves anything.
 */
import { applyPoolingRule, type PoolingRuleType } from "@/lib/split/pooling-rule";
import {
  MAX_SET_ASIDE_PERCENT,
  MIN_SET_ASIDE_PERCENT,
  splitWithSetAside,
} from "@/lib/split/set-aside";

/** A venue job role as the builder sees it. */
export interface BuilderRole {
  id: string;
  name: string;
  /** Points, at most 2 decimals (0.01–99.99). */
  points: number;
  /** Supervisor roles never share in the pool (#27): blocks can't use them. */
  isSupervisor: boolean;
}

/** The settings the builder produces; saved only when the owner approves. */
export interface RuleDraft {
  type: PoolingRuleType;
  /** Points per job-role id. */
  points: Record<string, number>;
  setAside: { staffRoleId: string; percent: number } | null;
}

export type TemplateId = "hours" | "servers-bussers" | "hours-x-points" | "points";

export interface RuleTemplate {
  id: TemplateId;
  label: string;
  description: string;
}

/** The builder's templates, in the order they are offered. */
export const TEMPLATES: RuleTemplate[] = [
  {
    id: "hours",
    label: "Split by hours",
    description: "Everyone shares by hours worked; job roles count the same.",
  },
  {
    id: "servers-bussers",
    label: "Servers 1.0 / Bussers 0.5",
    description: "Hours × role points, with Servers at 1.0 and Bussers at 0.5.",
  },
  {
    id: "hours-x-points",
    label: "Hours × role points",
    description: "Hours worked times each job role's current points.",
  },
  {
    id: "points",
    label: "Role points only",
    description: "Everyone who worked shares by job-role points; hours don't matter.",
  },
];

/** A sentence block, with the raw text the owner typed (validated by applyBlocks). */
export type RuleBlock =
  | { kind: "ratio"; roleA: string; roleB: string; times: string }
  | { kind: "setAside"; roleId: string; percent: string };

const SERVER_NAME = /^servers?$/i;
const BUSSER_NAME = /^bussers?$/i;
const MIN_POINTS_HUNDREDTHS = 1; // 0.01
const MAX_POINTS_HUNDREDTHS = 9999; // 99.99
const RATIO = /^\d+(\.\d{1,2})?$/;
const MIN_RATIO_HUNDREDTHS = 10; // 0.1
const MAX_RATIO_HUNDREDTHS = 1000; // 10
const WHOLE = /^\d+$/;

/** Why a template can't be used for these roles, or null when it can. */
export function templateUnavailableReason(id: TemplateId, roles: BuilderRole[]): string | null {
  if (id !== "servers-bussers") return null;
  return findRole(roles, SERVER_NAME) && findRole(roles, BUSSER_NAME)
    ? null
    : "Needs job roles named Server and Busser.";
}

/** The draft a template gives, starting from the roles' current points. */
export function applyTemplate(id: TemplateId, roles: BuilderRole[]): RuleDraft {
  const points = Object.fromEntries(roles.map((role) => [role.id, role.points]));
  switch (id) {
    case "hours":
      return { type: "HOURS", points, setAside: null };
    case "hours-x-points":
      return { type: "HOURS_X_POINTS", points, setAside: null };
    case "points":
      return { type: "POINTS", points, setAside: null };
    case "servers-bussers": {
      const server = findRole(roles, SERVER_NAME);
      const busser = findRole(roles, BUSSER_NAME);
      if (server) points[server.id] = 1;
      if (busser) points[busser.id] = 0.5;
      return { type: "HOURS_X_POINTS", points, setAside: null };
    }
  }
}

/** The draft after applying each valid block in order, and an error for each invalid one. */
export interface BlocksResult {
  draft: RuleDraft;
  /** Error message by block index. */
  errors: Record<number, string>;
}

/** Applies the blocks in order to `base`; an invalid block is skipped and reported. */
export function applyBlocks(
  base: RuleDraft,
  blocks: RuleBlock[],
  roles: BuilderRole[],
): BlocksResult {
  let draft: RuleDraft = { ...base, points: { ...base.points } };
  const errors: Record<number, string> = {};
  blocks.forEach((block, i) => {
    const result =
      block.kind === "ratio" ? applyRatio(draft, block, roles) : applySetAside(draft, block, roles);
    if (typeof result === "string") errors[i] = result;
    else draft = result;
  });
  return { draft, errors };
}

/** "Role A gets k× what role B gets": A's points become k × B's; B keeps its points. */
function applyRatio(
  draft: RuleDraft,
  block: Extract<RuleBlock, { kind: "ratio" }>,
  roles: BuilderRole[],
): RuleDraft | string {
  const roleA = roles.find((role) => role.id === block.roleA);
  const roleB = roles.find((role) => role.id === block.roleB);
  if (!roleA || !roleB) return "Pick a job role.";
  if (roleA.id === roleB.id) return "Pick two different roles.";
  const supervisor = [roleA, roleB].find((role) => role.isSupervisor);
  if (supervisor) return supervisorMessage(supervisor);

  const times = block.times.trim();
  if (!RATIO.test(times)) return "Enter how many times, e.g. 2 or 1.5.";
  const timesHundredths = toHundredths(times);
  if (timesHundredths < MIN_RATIO_HUNDREDTHS || timesHundredths > MAX_RATIO_HUNDREDTHS) {
    return "Enter a number from 0.1 to 10.";
  }

  // Exact integer math: hundredths × hundredths = ten-thousandths.
  const product = timesHundredths * Math.round((draft.points[roleB.id] ?? roleB.points) * 100);
  const points = product / 10000;
  if (product % 100 !== 0) {
    return `${roleA.name} would get ${points} points; points can have at most 2 decimals.`;
  }
  const hundredths = product / 100;
  if (hundredths < MIN_POINTS_HUNDREDTHS || hundredths > MAX_POINTS_HUNDREDTHS) {
    return `${roleA.name} would get ${points} points; points must be 0.01 to 99.99.`;
  }

  return {
    ...draft,
    // Under hours only, points don't count: switch to hours × role points so the ratio does.
    type: draft.type === "HOURS" ? "HOURS_X_POINTS" : draft.type,
    points: { ...draft.points, [roleA.id]: points },
  };
}

/** "Role keeps N% of the tips": one set-aside per venue. */
function applySetAside(
  draft: RuleDraft,
  block: Extract<RuleBlock, { kind: "setAside" }>,
  roles: BuilderRole[],
): RuleDraft | string {
  const role = roles.find((r) => r.id === block.roleId);
  if (!role) return "Pick a job role.";
  if (role.isSupervisor) return supervisorMessage(role);
  if (draft.setAside) return "Only one role can keep a set-aside.";

  const percentText = block.percent.trim();
  const percent = Number(percentText);
  if (
    !WHOLE.test(percentText) ||
    percent < MIN_SET_ASIDE_PERCENT ||
    percent > MAX_SET_ASIDE_PERCENT
  ) {
    return `Enter a whole percentage from ${MIN_SET_ASIDE_PERCENT} to ${MAX_SET_ASIDE_PERCENT}.`;
  }
  return { ...draft, setAside: { staffRoleId: role.id, percent } };
}

/** A block as a plain sentence, e.g. "Server gets 2× what Busser gets". */
export function blockSentence(block: RuleBlock, roles: BuilderRole[]): string {
  const name = (id: string): string => roles.find((role) => role.id === id)?.name ?? "…";
  return block.kind === "ratio"
    ? `${name(block.roleA)} gets ${block.times.trim()}× what ${name(block.roleB)} gets`
    : `${name(block.roleId)} keeps ${block.percent.trim()}% of the tips`;
}

/** One person on the sample shift. */
export interface SamplePerson {
  id: string;
  name: string;
  roleId: string;
  hours: number;
}

/** The sample shift's tips: $400.00. */
export const SAMPLE_TOTAL_CENTS = 40000;

/** Hours of the two sample people per job role. */
const SAMPLE_HOURS = [6, 4];

/** Two people (6h and 4h) per job role that may share in the pool. */
export function sampleShift(roles: BuilderRole[]): SamplePerson[] {
  return roles
    .filter((role) => !role.isSupervisor)
    .flatMap((role) =>
      SAMPLE_HOURS.map((hours, i) => ({
        id: `${role.id}-${i + 1}`,
        name: `${role.name} ${i + 1}`,
        roleId: role.id,
        hours,
      })),
    );
}

/** One row of the sample preview. */
export interface SampleRow {
  name: string;
  roleName: string;
  hours: number;
  /** The points the rule used (1 under hours only). */
  points: number;
  cents: number;
}

export interface SamplePreview {
  rows: SampleRow[];
  /** Cents the set-aside role kept (0 when none applied), and that role's name. */
  setAsideCents: number;
  setAsideRoleName: string | null;
}

/** Splits the sample shift with `draft`, using the same engine as real shifts. */
export function previewDraft(draft: RuleDraft, roles: BuilderRole[]): SamplePreview {
  const people = sampleShift(roles);
  const byId = new Map(roles.map((role) => [role.id, role]));
  const entries = people.map((person) =>
    applyPoolingRule(draft.type, {
      staffId: person.id,
      role: "STAFF",
      hours: person.hours,
      points: draft.points[person.roleId] ?? byId.get(person.roleId)?.points ?? 1,
    }),
  );
  const setAside = draft.setAside;
  const groupIds = new Set(
    people.filter((person) => person.roleId === setAside?.staffRoleId).map((person) => person.id),
  );
  const { shares, setAsideCents } = splitWithSetAside(
    { totalCents: people.length > 0 ? SAMPLE_TOTAL_CENTS : 0, entries },
    setAside ? { percent: setAside.percent, staffIds: groupIds } : null,
  );

  return {
    rows: people.map((person, i) => ({
      name: person.name,
      roleName: byId.get(person.roleId)?.name ?? "",
      hours: person.hours,
      points: entries[i].points,
      cents: shares[i].cents,
    })),
    setAsideCents,
    setAsideRoleName:
      setAsideCents > 0 && setAside ? (byId.get(setAside.staffRoleId)?.name ?? null) : null,
  };
}

function findRole(roles: BuilderRole[], name: RegExp): BuilderRole | undefined {
  return roles.find((role) => !role.isSupervisor && name.test(role.name.trim()));
}

function supervisorMessage(role: BuilderRole): string {
  return `${role.name} is a supervisor role and gets no share.`;
}

/** "1.25" → 125. The text already matched RATIO (at most 2 decimals). */
function toHundredths(text: string): number {
  const [whole, fraction = ""] = text.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}
