import { z } from "zod";

/** Validates the owner's add/edit staff role form. Stub: #26 AC2 (red). */
export const staffRoleSchema = z.object({
  name: z.string(),
  points: z.unknown(),
});

export type StaffRoleInput = { name: string; points: number };
