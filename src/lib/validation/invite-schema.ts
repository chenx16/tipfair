import { z } from "zod";

const INVITE_ROLES = ["MANAGER", "STAFF"] as const;
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_EMAIL = 254;
const EMAIL_MESSAGE = "Enter a valid email address";

/**
 * Validates the owner's "invite someone" form. The role is MANAGER or STAFF (never OWNER);
 * STAFF need a job role, and MANAGER invites drop any job role (managers get no tip points).
 * Emails are lowercased so they can be matched to the signed-in user's email.
 */
export const createInviteSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(MAX_EMAIL, EMAIL_MESSAGE)
      .pipe(z.email({ error: EMAIL_MESSAGE })),
    role: z.enum(INVITE_ROLES, { error: "Choose MANAGER or STAFF" }),
    staffRoleId: z.string().nullable().optional(),
  })
  .superRefine(({ role, staffRoleId }, ctx) => {
    if (role === "STAFF" && !(staffRoleId && ID.test(staffRoleId))) {
      ctx.addIssue({
        code: "custom",
        path: ["staffRoleId"],
        message: "Choose a job role for staff",
      });
    }
  })
  .transform(({ email, role, staffRoleId }) => ({
    email,
    role,
    staffRoleId: role === "STAFF" ? (staffRoleId ?? null) : null,
  }));

export type CreateInviteInput = z.output<typeof createInviteSchema>;
