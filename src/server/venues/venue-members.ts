import type { MembershipRole } from "../generated/prisma/enums";

export interface VenueMember {
  membershipId: string;
  name: string | null;
  email: string;
  role: MembershipRole;
  staffRole: { id: string; name: string } | null;
}

export interface PendingInvite {
  id: string;
  email: string;
  role: MembershipRole;
  staffRoleName: string | null;
  expiresAt: Date;
}

export interface VenueMembersData {
  venueId: string;
  venueName: string;
  viewerRole: MembershipRole;
  members: VenueMember[];
  /** Points as strings (Decimal), for display and client components. */
  staffRoles: Array<{ id: string; name: string; points: string }>;
  /** Unused, unexpired invites. Only the OWNER gets these; empty for managers. */
  pendingInvites: PendingInvite[];
}

export type VenueMembersPage = { status: "ok"; data: VenueMembersData } | { status: "forbidden" };

/** The members page of a venue, for its OWNER and MANAGERs only. */
export async function getVenueMembersPage(_venueId: string): Promise<VenueMembersPage> {
  return { status: "forbidden" };
}
