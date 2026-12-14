"use server";

import { refresh } from "next/cache";
import { RECORD_ID } from "@/lib/validation/member-role-schema";
import { requireRole } from "../auth/require-role";
import { getPrisma } from "../prisma";
import { lockVenueRow } from "./venue-lock";
import type { VenueAdminState } from "./venue-admin-state";

const formError = (message: string): VenueAdminState => ({
  status: "invalid",
  fieldErrors: {},
  formError: message,
});

/**
 * Owner-only: removes a MANAGER or STAFF member from the venue and writes a `membership.removed`
 * AuditLog row. The row is kept with `removedAt` set (their past shifts and shares point at it):
 * they lose access (requireRole) and leave the member list and shift roster. Runs under the venue
 * lock, like role changes, so it never races an approve. `membershipId` comes from the client:
 * it is checked and loaded scoped to the owner's venue (IDOR).
 */
export async function removeMember(
  venueId: string,
  membershipId: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _prevState: VenueAdminState,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _formData: FormData,
): Promise<VenueAdminState> {
  const owner = await requireRole(venueId, ["OWNER"]);
  if (!RECORD_ID.test(membershipId)) return formError("Member not found.");

  let refused: VenueAdminState | null;
  try {
    refused = await getPrisma().$transaction(async (tx) => {
      await lockVenueRow(tx, owner.venueId);
      const target = await tx.membership.findFirst({
        where: { id: membershipId, venueId: owner.venueId, removedAt: null },
        select: { id: true, role: true, staffRoleId: true },
      });
      if (!target) return formError("Member not found.");
      if (target.role === "OWNER") return formError("The owner cannot be removed.");

      const removedAt = new Date();
      await tx.membership.update({ where: { id: target.id }, data: { removedAt } });
      await tx.auditLog.create({
        data: {
          venueId: owner.venueId,
          actorId: owner.userId,
          action: "membership.removed",
          entityType: "Membership",
          entityId: target.id,
          before: { role: target.role, staffRoleId: target.staffRoleId },
          after: { removedAt: removedAt.toISOString() },
        },
      });
      return null;
    });
  } catch (error) {
    console.error("removeMember failed", error);
    return formError("Could not remove the member. Please try again.");
  }
  if (refused) return refused;

  refresh();
  return { status: "saved" };
}

/**
 * Owner-only: cancels an unused invite of this venue (the link stops working) and writes an
 * `invite.revoked` AuditLog row. Scoped to the owner's venue; an accepted invite is left alone.
 */
export async function revokeInvite(
  venueId: string,
  inviteId: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _prevState: VenueAdminState,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _formData: FormData,
): Promise<VenueAdminState> {
  const owner = await requireRole(venueId, ["OWNER"]);
  if (!RECORD_ID.test(inviteId)) return formError("Invite not found.");

  let refused: VenueAdminState | null;
  try {
    refused = await getPrisma().$transaction(async (tx) => {
      const where = { id: inviteId, venueId: owner.venueId, acceptedAt: null };
      const invite = await tx.invite.findFirst({
        where,
        select: { id: true, email: true, role: true },
      });
      if (!invite) return formError("Invite not found.");

      await tx.invite.deleteMany({ where });
      await tx.auditLog.create({
        data: {
          venueId: owner.venueId,
          actorId: owner.userId,
          action: "invite.revoked",
          entityType: "Invite",
          entityId: invite.id,
          before: { email: invite.email, role: invite.role },
          after: { revokedAt: new Date().toISOString() },
        },
      });
      return null;
    });
  } catch (error) {
    console.error("revokeInvite failed", error);
    return formError("Could not revoke the invite. Please try again.");
  }
  if (refused) return refused;

  refresh();
  return { status: "saved" };
}
