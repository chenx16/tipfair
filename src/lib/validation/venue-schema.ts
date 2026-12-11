import { z } from "zod";

/** Validates the "create venue" form. */
export const createVenueSchema = z.object({ name: z.string() });

export type CreateVenueInput = z.output<typeof createVenueSchema>;
