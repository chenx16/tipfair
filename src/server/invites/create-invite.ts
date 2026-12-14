"use server";

import { createInviteSchema, type CreateInviteInput } from "@/lib/validation/invite-schema";
import { toFieldErrors } from "@/lib/validation/shift-preview-schema";
import { requireRole } from "../auth/require-role";
import { getPrisma } from "../prisma";
import type { CreateInviteState, InviteFormValues } from "./create-invite-state";
import { generateInviteToken, hashInviteToken, inviteExpiresAt } from "./invite-token";

/**
 * Owner-only: invites an email to the venue as MANAGER or STAFF and returns the demo link.
 * `venueId` is bound by the page but still comes from the client, so requireRole checks it.
 * Only the token's hash is stored; the link is returned once and never shown again.
 */
export async function createInvite(
  venueId: string,
  _prevState: CreateInviteState,
  formData: FormData,
): Promise<CreateInviteState> {
  const owner = await requireRole(venueId, ["OWNER"]);

  const values = readValues(formData);
  const parsed = createInviteSchema.safeParse(values);
  if (!parsed.success) {
    return { status: "invalid", values, fieldErrors: toFieldErrors(parsed.error) };
  }

  const fieldErrors = await checkAgainstVenue(owner.venueId, parsed.data);
  if (fieldErrors) return { status: "invalid", values, fieldErrors };

  const token = generateInviteToken();
  try {
    await getPrisma().invite.create({
      data: {
        venueId: owner.venueId,
        email: parsed.data.email,
        role: parsed.data.role,
        staffRoleId: parsed.data.staffRoleId,
        tokenHash: hashInviteToken(token),
        invitedById: owner.userId,
        expiresAt: inviteExpiresAt(new Date()),
      },
      select: { id: true },
    });
  } catch (error) {
    console.error("createInvite failed", error);
    return {
      status: "invalid",
      values,
      fieldErrors: {},
      formError: "Could not create the invite. Please try again.",
    };
  }

  return {
    status: "created",
    email: parsed.data.email,
    role: parsed.data.role,
    link: `/invites/${token}`,
  };
}

function readValues(formData: FormData): InviteFormValues {
  const field = (name: string): string => String(formData.get(name) ?? "");
  return { email: field("email"), role: field("role"), staffRoleId: field("staffRoleId") };
}

/** The job role must belong to this venue, and the email must not already be a member. */
async function checkAgainstVenue(
  venueId: string,
  input: CreateInviteInput,
): Promise<Record<string, string> | null> {
  const prisma = getPrisma();
  if (input.staffRoleId) {
    const staffRole = await prisma.staffRole.findFirst({
      where: { id: input.staffRoleId, venueId },
      select: { id: true },
    });
    if (!staffRole) return { staffRoleId: "Choose a job role from this venue" };
  }

  const member = await prisma.membership.findFirst({
    where: {
      venueId,
      removedAt: null,
      user: { email: { equals: input.email, mode: "insensitive" } },
    },
    select: { id: true },
  });
  if (member) return { email: "Already a member of this venue" };
  return null;
}
