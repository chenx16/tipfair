/**
 * Pure tip-split engine. No I/O, no framework imports.
 * All money values are integer cents.
 */

/** App-level role. Only STAFF may receive a share of the tip pool. */
export type Role = "STAFF" | "MANAGER" | "OWNER";

export interface SplitEntry {
  staffId: string;
  role: Role;
  /** Hours worked this shift, at most 2 decimals (e.g. 6.5). */
  hours: number;
  /** Role points, at most 2 decimals, e.g. server 1.0, busser 0.5. Hours-only pooling uses 1. */
  points: number;
}

export interface SplitInput {
  /** Total pooled tips in integer cents. */
  totalCents: number;
  entries: SplitEntry[];
}

export interface Share {
  staffId: string;
  /** This entry's share in integer cents. */
  cents: number;
}

/**
 * Splits a tip pool across entries. Returns one share per entry, in input order.
 * Weights are exact integers (hours and points in hundredths) and shares are computed with
 * BigInt, so ties and remainders never depend on floating-point rounding (#61).
 */
export function splitTips(input: SplitInput): Share[] {
  return splitTipsDetailed(input).map(({ staffId, cents }) => ({ staffId, cents }));
}

/** A share with the leftover cent it received from rounding (0 or 1). */
export interface DetailedShare extends Share {
  /** 1 if this share got one of the cents left over after rounding down, else 0 (#28). */
  leftoverCents: number;
}

/** Like splitTips, but also says which shares got a leftover cent (#28). */
export function splitTipsDetailed(input: SplitInput): DetailedShare[] {
  validateInput(input);

  const { totalCents, entries } = input;
  if (totalCents === 0) {
    return entries.map((entry) => ({ staffId: entry.staffId, cents: 0, leftoverCents: 0 }));
  }

  const total = BigInt(totalCents);
  const weights = entries.map(weightOf);
  const totalWeight = sumBig(weights);
  const base = weights.map((weight) => (total * weight) / totalWeight);
  const remainders = weights.map((weight) => (total * weight) % totalWeight);
  const recipients = leftoverRecipients(total, entries, base, remainders);

  return entries.map((entry, i) => {
    const leftoverCents = recipients.has(i) ? 1 : 0;
    return { staffId: entry.staffId, cents: Number(base[i]) + leftoverCents, leftoverCents };
  });
}

/** Throws if the input breaks a PRD rule. Checks run in a fixed order. */
function validateInput({ totalCents, entries }: SplitInput): void {
  if (totalCents < 0) {
    throw new Error(`Total must not be negative (got ${totalCents} cents)`);
  }
  entries.forEach(validateEntry);
  if (totalCents > 0 && sumBig(entries.map(weightOf)) === BigInt(0)) {
    throw new Error("Cannot split a positive total when every weight is zero");
  }
}

function validateEntry(entry: SplitEntry): void {
  if (isExcludedFromPool(entry.role)) {
    throw new Error(`${entry.role} ${entry.staffId} cannot receive a share of the tip pool`);
  }
  if (entry.hours < 0) {
    throw new Error(`Hours must not be negative for ${entry.staffId}`);
  }
  if (entry.points < 0) {
    throw new Error(`Points must not be negative for ${entry.staffId}`);
  }
  if (toHundredths(entry.hours) === null) {
    throw new Error(`Hours must be a number with at most 2 decimals for ${entry.staffId}`);
  }
  if (toHundredths(entry.points) === null) {
    throw new Error(`Points must be a number with at most 2 decimals for ${entry.staffId}`);
  }
}

/** Federal tip-pool rule: managers and owners may not share in the pool. */
function isExcludedFromPool(role: Role): boolean {
  return role === "MANAGER" || role === "OWNER";
}

/** A value with at most 2 decimals as a whole number of hundredths (6.5 → 650), else null. */
function toHundredths(value: number): bigint | null {
  const scaled = value * 100;
  const rounded = Math.round(scaled);
  if (!Number.isSafeInteger(rounded) || Math.abs(scaled - rounded) > 1e-6) return null;
  return BigInt(rounded);
}

/**
 * Weight of an entry = hours × points, exact, in hundredths × hundredths (6h × 0.5 → 30000).
 * Expects validated input (at most 2 decimals); anything else counts as 0.
 */
export function weightOf(entry: Pick<SplitEntry, "hours" | "points">): bigint {
  return (toHundredths(entry.hours) ?? BigInt(0)) * (toHundredths(entry.points) ?? BigInt(0));
}

/**
 * The entries that get one of the cents lost to rounding down, in leftover order.
 * There are always fewer leftover cents than entries; anything else is a bug, so it throws.
 */
function leftoverRecipients(
  total: bigint,
  entries: SplitEntry[],
  base: bigint[],
  remainders: bigint[],
): Set<number> {
  const leftover = Number(total - sumBig(base));
  if (leftover < 0 || leftover > entries.length) {
    throw new Error("Split engine invariant broken: leftover cents out of range");
  }
  return new Set(leftoverOrder(entries, remainders).slice(0, leftover));
}

/** Entry indices ranked by largest remainder (exact, same denominator), ties by staffId ascending. */
function leftoverOrder(entries: SplitEntry[], remainders: bigint[]): number[] {
  return entries
    .map((entry, i) => ({ index: i, staffId: entry.staffId, remainder: remainders[i] }))
    .sort((a, b) => compareBig(b.remainder, a.remainder) || compareIds(a.staffId, b.staffId))
    .map(({ index }) => index);
}

function compareBig(a: bigint, b: bigint): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function sumBig(values: bigint[]): bigint {
  return values.reduce((acc, value) => acc + value, BigInt(0));
}
