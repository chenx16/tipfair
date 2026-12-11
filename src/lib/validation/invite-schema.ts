import { z } from "zod";

/** Validates the owner's "invite someone" form. */
export const createInviteSchema = z.object({
  email: z.string(),
  role: z.string(),
  staffRoleId: z.string().nullable(),
});

export type CreateInviteInput = z.output<typeof createInviteSchema>;
