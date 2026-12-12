import { z } from "zod";

const MAX_ROLE_NAME = 40;
/**
 * Plain decimal with at most 2 decimals. Up to 3 integer digits so that e.g. "100" gets the
 * range message; the range check keeps it within StaffRole.points Decimal(4,2).
 */
const POINTS_FORMAT = /^\d{1,3}(\.\d{1,2})?$/;
const MIN_POINTS = 0.01;
const MAX_POINTS = 99.99;

/** Job-role points: a plain number with at most 2 decimals, 0.01–99.99. */
export const pointsSchema = z
  .string("Points must be a number with at most 2 decimals")
  .trim()
  .regex(POINTS_FORMAT, "Points must be a number with at most 2 decimals")
  .transform(Number)
  .refine(
    (value) => value >= MIN_POINTS && value <= MAX_POINTS,
    `Points must be between ${MIN_POINTS} and ${MAX_POINTS}`,
  );

/**
 * Validates the owner's add/edit staff role form. Points are role weights, not money: a
 * plain number with at most 2 decimals. A supervisor role keeps its members out of the tip pool
 * (federal tip-pool rule, #27). Unknown fields (e.g. a venueId) are dropped.
 */
export const staffRoleSchema = z.object({
  name: z
    .string("Role name is required")
    .trim()
    .min(1, "Role name is required")
    .max(MAX_ROLE_NAME, `Role name must be at most ${MAX_ROLE_NAME} characters`),
  points: pointsSchema,
  /** The "supervisor" checkbox: "on" when ticked, absent otherwise (#27). */
  isSupervisor: z
    .literal("on", "Supervisor must be ticked or left empty")
    .nullish()
    .transform((value) => value === "on"),
});

export type StaffRoleInput = z.output<typeof staffRoleSchema>;
