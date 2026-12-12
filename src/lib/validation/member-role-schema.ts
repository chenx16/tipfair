import { z } from "zod";
import { TIP_POOL_EXCLUSION_MESSAGE } from "@/lib/split/tip-pool-rule";

/** Roles an owner can give: MANAGER or STAFF. OWNER is only ever set by creating a venue. */
export const ASSIGNABLE_ROLES = ["MANAGER", "STAFF"] as const;

/** Ids from the client (cuids or seed slugs) before any lookup. */
export const RECORD_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** Fields shared by the invite form and the change-role form. */
export const roleFields = {
  role: z.enum(ASSIGNABLE_ROLES, { error: "Choose MANAGER or STAFF" }),
  staffRoleId: z.string().nullable().optional(),
};

interface RoleValues {
  role: (typeof ASSIGNABLE_ROLES)[number];
  staffRoleId?: string | null;
}

/**
 * STAFF need a job role (it carries their tip points). A MANAGER sent with a job role is
 * rejected, not silently fixed: managers can't be in the tip pool (federal tip-pool rule, #27).
 */
export function requireJobRoleForStaff(values: RoleValues, ctx: z.RefinementCtx): void {
  if (values.role === "STAFF" && !(values.staffRoleId && RECORD_ID.test(values.staffRoleId))) {
    ctx.addIssue({ code: "custom", path: ["staffRoleId"], message: "Choose a job role for staff" });
  }
  if (values.role === "MANAGER" && values.staffRoleId) {
    ctx.addIssue({ code: "custom", path: ["staffRoleId"], message: TIP_POOL_EXCLUSION_MESSAGE });
  }
}

/** A MANAGER has no job role (an empty field reads as none). */
export function jobRoleFor(values: RoleValues): string | null {
  return values.role === "STAFF" ? (values.staffRoleId ?? null) : null;
}

/** Validates the owner's change-role form for one member. */
export const memberRoleSchema = z
  .object(roleFields)
  .superRefine(requireJobRoleForStaff)
  .transform((values) => ({ role: values.role, staffRoleId: jobRoleFor(values) }));

export type MemberRoleInput = z.output<typeof memberRoleSchema>;
