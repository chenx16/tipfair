import { z } from "zod";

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

/** STAFF need a job role (it carries their tip points); MANAGER gets none. */
export function requireJobRoleForStaff(values: RoleValues, ctx: z.RefinementCtx): void {
  if (values.role === "STAFF" && !(values.staffRoleId && RECORD_ID.test(values.staffRoleId))) {
    ctx.addIssue({ code: "custom", path: ["staffRoleId"], message: "Choose a job role for staff" });
  }
}

/** Drops the job role of a MANAGER (managers get no share of the pool). */
export function jobRoleFor(values: RoleValues): string | null {
  return values.role === "STAFF" ? (values.staffRoleId ?? null) : null;
}

/** Validates the owner's change-role form for one member. */
export const memberRoleSchema = z
  .object(roleFields)
  .superRefine(requireJobRoleForStaff)
  .transform((values) => ({ role: values.role, staffRoleId: jobRoleFor(values) }));

export type MemberRoleInput = z.output<typeof memberRoleSchema>;
