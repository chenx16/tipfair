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
  return {
    venue: { name: "Demo Café" },
    poolingRuleType: "HOURS_X_POINTS",
    staffRoles: [
      { name: "Server", points: 1 },
      { name: "Busser", points: 0.5 },
    ],
    people: [
      { email: "owner@example.com", name: "Olivia Owner", role: "OWNER" },
      { email: "manager@example.com", name: "Marco Manager", role: "MANAGER" },
      { email: "sam@example.com", name: "Sam Server", role: "STAFF", staffRole: "Server" },
      { email: "sky@example.com", name: "Sky Server", role: "STAFF", staffRole: "Server" },
      { email: "ben@example.com", name: "Ben Busser", role: "STAFF", staffRole: "Busser" },
    ],
  };
}
