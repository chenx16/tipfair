import type { Role } from "./split-tips";

/** Shown when a shift or a role assignment would give a manager, owner or supervisor a share. */
export const TIP_POOL_EXCLUSION_MESSAGE =
  "Managers, owners and supervisors can't receive a share of the tip pool (federal tip-pool rule).";

/** A venue member as the tip-pool rule sees them. */
export interface PoolCandidate {
  role: Role;
  /** Their job role is marked supervisor (#27). */
  supervisor: boolean;
}

/**
 * Federal tip-pool rule: only STAFF who are not supervisors may share in the pool. Pure.
 */
export function isPoolEligible(candidate: PoolCandidate): boolean {
  return candidate.role === "STAFF" && !candidate.supervisor;
}
