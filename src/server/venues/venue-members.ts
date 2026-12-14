import type { MembershipRole } from "../generated/prisma/enums";
import { requireRole } from "../auth/require-role";
import { ForbiddenError, NotSignedInError } from "../auth/role-guard";
import { getPrisma } from "../prisma";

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

/**
 * The members page of a venue, for its OWNER and MANAGERs only (STAFF, other venues and
 * signed-out users get "forbidden" and no data). Only the OWNER also gets pending invites.
 */
export async function getVenueMembersPage(venueId: string): Promise<VenueMembersPage> {
  let viewer;
  try {
    viewer = await requireRole(venueId, ["OWNER", "MANAGER"]);
  } catch (error) {
    if (error instanceof ForbiddenError || error instanceof NotSignedInError) {
      return { status: "forbidden" };
    }
    throw error;
  }

  const prisma = getPrisma();
  const venue = await prisma.venue.findUnique({
    where: { id: viewer.venueId },
    select: {
      name: true,
      memberships: {
        where: { removedAt: null },
        select: {
          id: true,
          role: true,
          user: { select: { name: true, email: true } },
          staffRole: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "asc" },
      },
      staffRoles: { select: { id: true, name: true, points: true }, orderBy: { points: "desc" } },
    },
  });
  if (!venue) return { status: "forbidden" };

  const pendingInvites = viewer.role === "OWNER" ? await listPendingInvites(viewer.venueId) : [];

  return {
    status: "ok",
    data: {
      venueId: viewer.venueId,
      venueName: venue.name,
      viewerRole: viewer.role,
      members: venue.memberships.map((m) => ({
        membershipId: m.id,
        name: m.user.name,
        email: m.user.email,
        role: m.role,
        staffRole: m.staffRole,
      })),
      staffRoles: venue.staffRoles.map((r) => ({
        id: r.id,
        name: r.name,
        points: r.points.toString(),
      })),
      pendingInvites,
    },
  };
}

/** Unused, unexpired invites of the venue. The token hash is never selected. */
async function listPendingInvites(venueId: string): Promise<PendingInvite[]> {
  const invites = await getPrisma().invite.findMany({
    where: { venueId, acceptedAt: null, expiresAt: { gt: new Date() } },
    select: {
      id: true,
      email: true,
      role: true,
      expiresAt: true,
      staffRole: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  return invites.map((i) => ({
    id: i.id,
    email: i.email,
    role: i.role,
    staffRoleName: i.staffRole?.name ?? null,
    expiresAt: i.expiresAt,
  }));
}
