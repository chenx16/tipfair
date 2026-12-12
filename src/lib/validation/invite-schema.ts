import { z } from "zod";
import { jobRoleFor, requireJobRoleForStaff, roleFields } from "./member-role-schema";

const MAX_EMAIL = 254;
const EMAIL_MESSAGE = "Enter a valid email address";

/**
 * Validates the owner's "invite someone" form. The role is MANAGER or STAFF (never OWNER);
 * STAFF need a job role; a MANAGER invite with a job role is rejected (managers can't be in the
 * tip pool, #27).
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
    ...roleFields,
  })
  .superRefine(requireJobRoleForStaff)
  .transform((values) => ({
    email: values.email,
    role: values.role,
    staffRoleId: jobRoleFor(values),
  }));

export type CreateInviteInput = z.output<typeof createInviteSchema>;
