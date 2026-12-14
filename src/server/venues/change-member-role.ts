"use server";

import { refresh } from "next/cache";
import { RECORD_ID, memberRoleSchema } from "@/lib/validation/member-role-schema";
import { toFieldErrors } from "@/lib/validation/shift-preview-schema";
import { requireRole } from "../auth/require-role";
import { getPrisma } from "../prisma";
import { lockVenueRow } from "./venue-lock";
import type { ChangeMemberRoleState } from "./change-member-role-state";

const formError = (message: string): ChangeMemberRoleState => ({
  status: "invalid",
  fieldErrors: {},
  formError: message,
});

/**
 * Owner-only: changes a member between MANAGER and STAFF (with a job role from this venue)
 * and writes an AuditLog row. `venueId` and `membershipId` are bound by the page but still
 * come from the client: the membership is loaded scoped to the owner's venue (IDOR), and the
 * OWNER's own membership never changes.
 */
export async function changeMemberRole(
  venueId: string,
  membershipId: string,
  _prevState: ChangeMemberRoleState,
  formData: FormData,
): Promise<ChangeMemberRoleState> {
  const owner = await requireRole(venueId, ["OWNER"]);

  const parsed = memberRoleSchema.safeParse({
    role: formData.get("role"),
    staffRoleId: formData.get("staffRoleId"),
  });
  if (!parsed.success) return { status: "invalid", fieldErrors: toFieldErrors(parsed.error) };
  if (!RECORD_ID.test(membershipId)) return formError("Member not found.");

  const prisma = getPrisma();
  const next = parsed.data;
  if (next.staffRoleId) {
    const staffRole = await prisma.staffRole.findFirst({
      where: { id: next.staffRoleId, venueId: owner.venueId },
      select: { id: true },
    });
    if (!staffRole) {
      return {
        status: "invalid",
        fieldErrors: { staffRoleId: "Choose a job role from this venue" },
      };
    }
  }

  let refused: ChangeMemberRoleState | null;
  try {
    refused = await prisma.$transaction(async (tx) => {
      // Waits for an approve of this venue in progress, so it never saves a share for someone
      // who stopped being STAFF mid-approve (#61). The member is read under the lock, so the
      // OWNER check and the audit "before" are current (#62 security review Low 3).
      await lockVenueRow(tx, owner.venueId);
      const target = await tx.membership.findFirst({
        where: { id: membershipId, venueId: owner.venueId, removedAt: null },
        select: { id: true, role: true, staffRoleId: true },
      });
      if (!target) return formError("Member not found.");
      if (target.role === "OWNER") return formError("The owner's role cannot be changed.");

      await tx.membership.update({
        where: { id: target.id },
        data: { role: next.role, staffRoleId: next.staffRoleId },
      });
      await tx.auditLog.create({
        data: {
          venueId: owner.venueId,
          actorId: owner.userId,
          action: "membership.role_changed",
          entityType: "Membership",
          entityId: target.id,
          before: { role: target.role, staffRoleId: target.staffRoleId },
          after: { role: next.role, staffRoleId: next.staffRoleId },
        },
      });
      return null;
    });
  } catch (error) {
    console.error("changeMemberRole failed", error);
    return formError("Could not change the role. Please try again.");
  }
  if (refused) return refused;

  refresh();
  return { status: "saved" };
}
