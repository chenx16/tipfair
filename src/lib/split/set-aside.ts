/**
 * Set-aside (#32): one job role keeps a percentage of a shift's tips, shared among that role's
 * members who worked; everyone else splits the rest. Pure: no I/O. Integer cents throughout.
 */
import {
  splitTipsDetailed,
  weightOf,
  type DetailedShare,
  type SplitEntry,
  type SplitInput,
} from "./split-tips";

/** A set-aside for one shift: the percentage and the entries (staffIds) in the set-aside role. */
export interface SetAside {
  /** Whole percent, 1–50. */
  percent: number;
  staffIds: ReadonlySet<string>;
}

/** Lowest and highest set-aside percentage. */
export const MIN_SET_ASIDE_PERCENT = 1;
export const MAX_SET_ASIDE_PERCENT = 50;

/** The shares, and how many cents the set-aside group got (0 when no set-aside applied). */
export interface SetAsideSplit {
  shares: DetailedShare[];
  setAsideCents: number;
}

/**
 * Splits `input` with an optional set-aside. The set-aside group gets floor(total × percent /
 * 100), split among the group by weight; the others split the rest by weight. If either side has
 * no weight (nobody in the role worked, or only they did), the whole total is split normally.
 * Leftover cents follow the engine's rule within each side. Shares come back in input order.
 */
export function splitWithSetAside(input: SplitInput, setAside: SetAside | null): SetAsideSplit {
  if (!setAside) return { shares: splitTipsDetailed(input), setAsideCents: 0 };
  validatePercent(setAside.percent);

  if (!setAsideApplies(input.entries, setAside.staffIds)) {
    return { shares: splitTipsDetailed(input), setAsideCents: 0 };
  }
  const indexes = input.entries.map((_, i) => i);
  const group = indexes.filter((i) => setAside.staffIds.has(input.entries[i].staffId));
  const rest = indexes.filter((i) => !setAside.staffIds.has(input.entries[i].staffId));

  const setAsideCents = Math.floor((input.totalCents * setAside.percent) / 100);
  const groupShares = splitTipsDetailed({
    totalCents: setAsideCents,
    entries: group.map((i) => input.entries[i]),
  });
  const restShares = splitTipsDetailed({
    totalCents: input.totalCents - setAsideCents,
    entries: rest.map((i) => input.entries[i]),
  });

  const shares: DetailedShare[] = new Array(input.entries.length);
  group.forEach((i, k) => (shares[i] = groupShares[k]));
  rest.forEach((i, k) => (shares[i] = restShares[k]));
  return { shares, setAsideCents };
}

/** Whether a set-aside applies: someone in the group and someone outside it both have weight. */
export function setAsideApplies(entries: SplitEntry[], staffIds: ReadonlySet<string>): boolean {
  const hasWeight = (entry: SplitEntry): boolean => weightOf(entry) > BigInt(0);
  return (
    entries.some((entry) => staffIds.has(entry.staffId) && hasWeight(entry)) &&
    entries.some((entry) => !staffIds.has(entry.staffId) && hasWeight(entry))
  );
}

function validatePercent(percent: number): void {
  if (
    !Number.isInteger(percent) ||
    percent < MIN_SET_ASIDE_PERCENT ||
    percent > MAX_SET_ASIDE_PERCENT
  ) {
    throw new Error(
      `Set-aside percent must be a whole number from ${MIN_SET_ASIDE_PERCENT} to ${MAX_SET_ASIDE_PERCENT}`,
    );
  }
}
