import type { MembershipRole, PoolingRuleType } from "../generated/prisma/enums";

export interface DemoStaffRole {
  name: string;
  /** Role points, e.g. 1 for Server, 0.5 for Busser. Stored as Decimal(4,2). */
  points: number;
}

export interface DemoPerson {
  email: string;
  name: string;
  role: MembershipRole;
  /** Name of the person's StaffRole. Only STAFF have one. */
  staffRole?: string;
}

export interface DemoSeed {
  venue: { name: string };
  poolingRuleType: PoolingRuleType;
  staffRoles: DemoStaffRole[];
  people: DemoPerson[];
}

/** The demo venue's data: what to write, with no database access. */
export function buildDemoSeed(): DemoSeed {
  return { venue: { name: "" }, poolingRuleType: "HOURS_X_POINTS", staffRoles: [], people: [] };
}
