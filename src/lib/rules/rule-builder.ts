/**
 * Rule builder (#32): templates and plain-language sentence blocks that convert to a venue's
 * rule settings (rule type, job-role points, set-aside), and a preview on a sample shift.
 * Deterministic and pure: no AI, no I/O. Nothing here saves anything.
 */
import type { PoolingRuleType } from "@/lib/split/pooling-rule";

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
export const TEMPLATES: RuleTemplate[] = [];

/** A sentence block, with the raw text the owner typed (validated by applyBlocks). */
export type RuleBlock =
  | { kind: "ratio"; roleA: string; roleB: string; times: string }
  | { kind: "setAside"; roleId: string; percent: string };

/** Why a template can't be used for these roles, or null when it can. */
export function templateUnavailableReason(id: TemplateId, roles: BuilderRole[]): string | null {
  void id;
  void roles;
  return null;
}

/** The draft a template gives, starting from the roles' current points. */
export function applyTemplate(id: TemplateId, roles: BuilderRole[]): RuleDraft {
  void id;
  void roles;
  return { type: "HOURS", points: {}, setAside: null };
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
  void blocks;
  void roles;
  return { draft: base, errors: {} };
}

/** A block as a plain sentence, e.g. "Servers get 2× what Bussers get". */
export function blockSentence(block: RuleBlock, roles: BuilderRole[]): string {
  void block;
  void roles;
  return "";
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

/** Two people (6h and 4h) per job role that may share in the pool. */
export function sampleShift(roles: BuilderRole[]): SamplePerson[] {
  void roles;
  return [];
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
  void draft;
  void roles;
  return { rows: [], setAsideCents: 0, setAsideRoleName: null };
}
