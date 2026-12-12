/**
 * Set-aside (#32): one job role keeps a percentage of a shift's tips, shared among that role's
 * members who worked; everyone else splits the rest. Pure: no I/O. Integer cents throughout.
 */
import { type DetailedShare, type SplitInput } from "./split-tips";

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
  void input;
  void setAside;
  return { shares: [], setAsideCents: 0 };
}
