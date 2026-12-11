"use server";

import { redirect } from "next/navigation";
import { toFieldErrors } from "@/lib/validation/shift-preview-schema";
import { createVenueSchema } from "@/lib/validation/venue-schema";
import { requireUser } from "../auth/current-user";
import { getPrisma } from "../prisma";
import type { CreateVenueState } from "./create-venue-state";
import { DEFAULT_POOLING_RULE_TYPE, DEFAULT_STAFF_ROLES } from "./default-venue-setup";

/**
 * Creates a venue owned by the signed-in user, with the default job roles and pooling rule,
 * then opens its members page. Uses requireUser, not requireRole: the caller has no
 * membership until the venue exists. The owner always comes from the session.
 */
export async function createVenue(
  _prevState: CreateVenueState,
  formData: FormData,
): Promise<CreateVenueState> {
  const user = await requireUser();

  const values = { name: String(formData.get("name") ?? "") };
  const parsed = createVenueSchema.safeParse(values);
  if (!parsed.success) {
    return { status: "invalid", values, fieldErrors: toFieldErrors(parsed.error) };
  }

  let venueId: string;
  try {
    const venue = await getPrisma().venue.create({
      data: {
        name: parsed.data.name,
        memberships: { create: { userId: user.id, role: "OWNER" } },
        staffRoles: { create: DEFAULT_STAFF_ROLES.map(({ name, points }) => ({ name, points })) },
        poolingRule: { create: { type: DEFAULT_POOLING_RULE_TYPE } },
      },
      select: { id: true },
    });
    venueId = venue.id;
  } catch (error) {
    console.error("createVenue failed", error);
    return {
      status: "invalid",
      values,
      fieldErrors: {},
      formError: "Could not create the venue. Please try again.",
    };
  }

  redirect(`/venues/${venueId}/members`);
}
