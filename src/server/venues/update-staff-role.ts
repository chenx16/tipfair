"use server";

import { refresh } from "next/cache";
import { RECORD_ID } from "@/lib/validation/member-role-schema";
import { toFieldErrors } from "@/lib/validation/shift-preview-schema";
import { staffRoleSchema } from "@/lib/validation/staff-role-schema";
import { requireRole } from "../auth/require-role";
import type { Membership } from "../generated/prisma/client";
import { getPrisma } from "../prisma";
import { settingsAccessError } from "./settings-access";
import type { SettingsFormState } from "./settings-form-state";
import { staffRoleFormFields, staffRoleSaveError } from "./staff-role-errors";

const NOT_FOUND: SettingsFormState = {
  status: "invalid",
  fieldErrors: {},
  formError: "Role not found.",
};

/**
 * Owner-only: renames a job role or changes its points, and writes an AuditLog row.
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

  const prisma = getPrisma();
  try {
    const current = await prisma.staffRole.findFirst({
      where: { id: staffRoleId, venueId: owner.venueId },
      select: { id: true, name: true, points: true },
    });
    if (!current) return NOT_FOUND;

    const before = { name: current.name, points: current.points.toNumber() };
    if (before.name === next.name && before.points === next.points) return { status: "saved" };

    await prisma.$transaction(async (tx) => {
      await tx.staffRole.update({ where: { id: current.id }, data: next });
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
    });
  } catch (error) {
    return staffRoleSaveError(error, "updateStaffRole");
  }

  refresh();
  return { status: "saved" };
}
