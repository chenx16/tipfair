"use server";

import { refresh } from "next/cache";
import { toFieldErrors } from "@/lib/validation/shift-preview-schema";
import { staffRoleSchema } from "@/lib/validation/staff-role-schema";
import { requireRole } from "../auth/require-role";
import { getPrisma } from "../prisma";
import type { SettingsFormState } from "./settings-form-state";
import { staffRoleFormFields, staffRoleSaveError } from "./staff-role-errors";

/**
 * Owner-only: adds a job role with points to the owner's venue and writes an AuditLog row.
 * The venue comes from requireRole, never from the form.
 */
export async function addStaffRole(
  venueId: string,
  _prevState: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  const owner = await requireRole(venueId, ["OWNER"]);

  const parsed = staffRoleSchema.safeParse(staffRoleFormFields(formData));
  if (!parsed.success) return { status: "invalid", fieldErrors: toFieldErrors(parsed.error) };
  const { name, points } = parsed.data;

  try {
    await getPrisma().$transaction(async (tx) => {
      const role = await tx.staffRole.create({
        data: { venueId: owner.venueId, name, points },
        select: { id: true },
      });
      await tx.auditLog.create({
        data: {
          venueId: owner.venueId,
          actorId: owner.userId,
          action: "staff_role.created",
          entityType: "StaffRole",
          entityId: role.id,
          after: { name, points },
        },
      });
    });
  } catch (error) {
    return staffRoleSaveError(error, "addStaffRole");
  }

  refresh();
  return { status: "saved" };
}
