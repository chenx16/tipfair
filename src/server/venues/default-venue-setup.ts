import type { PoolingRuleType } from "../generated/prisma/enums";

export interface DefaultStaffRole {
  name: string;
  /** Role points, stored as Decimal(4,2). */
  points: number;
}

/** Job roles every new venue starts with; owners edit them on the pooling settings page (#26). */
export const DEFAULT_STAFF_ROLES: readonly DefaultStaffRole[] = [
  { name: "Server", points: 1 },
  { name: "Busser", points: 0.5 },
];

/** Pooling rule every new venue starts with. */
export const DEFAULT_POOLING_RULE_TYPE: PoolingRuleType = "HOURS_X_POINTS";
