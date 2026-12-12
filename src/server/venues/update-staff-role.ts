"use server";

import { refresh } from "next/cache";
import { RECORD_ID } from "@/lib/validation/member-role-schema";
import { toFieldErrors } from "@/lib/validation/shift-preview-schema";
import { staffRoleSchema } from "@/lib/validation/staff-role-schema";
import { requireRole } from "../auth/require-role";
import type { Membership } from "../generated/prisma/client";
import { getPrisma } from "../prisma";
import { settingsAccessError } from "./settings-access";
import { lockVenueRow } from "./venue-lock";
import type { SettingsFormState } from "./settings-form-state";
import { staffRoleFormFields, staffRoleSaveError } from "./staff-role-errors";

const NOT_FOUND: SettingsFormState = {
  status: "invalid",
  fieldErrors: {},
  formError: "Role not found.",
};

/**
 * Owner-only: renames a job role, changes its points or marks it as supervisor (#27), and writes
 * an AuditLog row.
 * `staffRoleId` is bound by the page but still comes from the client, so the role is loaded
 * scoped to the owner's venue (IDOR). New points apply to shifts entered from now on; saved
 * shifts keep the points copied into their entries.
 */
export async function updateStaffRole(
  venueId: string,
  staffRoleId: string,
  _prevState: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  let owner: Membership;
  try {
    owner = await requireRole(venueId, ["OWNER"]);
  } catch (error) {
    return settingsAccessError(error);
  }

  const parsed = staffRoleSchema.safeParse(staffRoleFormFields(formData));
  if (!parsed.success) return { status: "invalid", fieldErrors: toFieldErrors(parsed.error) };
  if (!RECORD_ID.test(staffRoleId)) return NOT_FOUND;
  const next = parsed.data;

  try {
    const found = await getPrisma().$transaction(async (tx) => {
      await lockVenueRow(tx, owner.venueId);
      const current = await tx.staffRole.findFirst({
        where: { id: staffRoleId, venueId: owner.venueId },
        select: { id: true, name: true, points: true, isSupervisor: true },
      });
      if (!current) return false;

      const before = {
        name: current.name,
        points: current.points.toNumber(),
        isSupervisor: current.isSupervisor,
      };
      const unchanged =
        before.name === next.name &&
        before.points === next.points &&
        before.isSupervisor === next.isSupervisor;
      if (unchanged) return true;

      // Built field by field from the parsed form, never the parsed object itself (A04).
      await tx.staffRole.update({
        where: { id: current.id },
        data: { name: next.name, points: next.points, isSupervisor: next.isSupervisor },
      });
      await tx.auditLog.create({
        data: {
          venueId: owner.venueId,
          actorId: owner.userId,
          action: "staff_role.updated",
          entityType: "StaffRole",
          entityId: current.id,
          before,
          after: next,
        },
      });
      return true;
    });
    if (!found) return NOT_FOUND;
  } catch (error) {
    return staffRoleSaveError(error, "updateStaffRole");
  }

  refresh();
  return { status: "saved" };
}
