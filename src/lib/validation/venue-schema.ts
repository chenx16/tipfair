import { z } from "zod";

const MAX_VENUE_NAME = 80;

/** Validates the "create venue" form. Unknown fields (e.g. a userId or role) are dropped. */
export const createVenueSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Venue name is required")
    .max(MAX_VENUE_NAME, `Venue name must be at most ${MAX_VENUE_NAME} characters`),
});

export type CreateVenueInput = z.output<typeof createVenueSchema>;
