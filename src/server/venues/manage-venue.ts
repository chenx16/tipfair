"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { toFieldErrors } from "@/lib/validation/shift-preview-schema";
import { createVenueSchema } from "@/lib/validation/venue-schema";
import { requireRole } from "../auth/require-role";
import { getPrisma } from "../prisma";
import { lockVenueRow } from "./venue-lock";
import type { VenueAdminState } from "./venue-admin-state";

const formError = (message: string): VenueAdminState => ({
  status: "invalid",
  fieldErrors: {},
  formError: message,
});

/**
 * Owner-only: renames the venue and writes a `venue.renamed` AuditLog row. The old name is read
 * under the venue lock, so the audit "before" is current.
 */
export async function renameVenue(
  venueId: string,
  _prevState: VenueAdminState,
  formData: FormData,
): Promise<VenueAdminState> {
  const owner = await requireRole(venueId, ["OWNER"]);

  const parsed = createVenueSchema.safeParse({ name: String(formData.get("name") ?? "") });
  if (!parsed.success) return { status: "invalid", fieldErrors: toFieldErrors(parsed.error) };
  const name = parsed.data.name;

  try {
    await getPrisma().$transaction(async (tx) => {
      await lockVenueRow(tx, owner.venueId);
      const venue = await tx.venue.findUnique({
        where: { id: owner.venueId },
        select: { id: true, name: true },
      });
      await tx.venue.update({ where: { id: owner.venueId }, data: { name } });
      await tx.auditLog.create({
        data: {
          venueId: owner.venueId,
          actorId: owner.userId,
          action: "venue.renamed",
          entityType: "Venue",
          entityId: owner.venueId,
          before: { name: venue?.name ?? null },
          after: { name },
        },
      });
    });
  } catch (error) {
    console.error("renameVenue failed", error);
    return formError("Could not rename the venue. Please try again.");
  }

  refresh();
  return { status: "saved" };
}

/**
 * Owner-only: deletes the venue after the owner types its exact name. The venue is archived
 * (`archivedAt`), not dropped: it disappears from every member's dashboard and nobody can open
 * its pages (requireRole skips archived venues), while its shifts and the append-only audit log
 * are kept. Writes a `venue.deleted` AuditLog row, then opens the dashboard.
 */
export async function deleteVenue(
  venueId: string,
  _prevState: VenueAdminState,
  formData: FormData,
): Promise<VenueAdminState> {
  const owner = await requireRole(venueId, ["OWNER"]);
  const confirmName = String(formData.get("confirmName") ?? "").trim();

  let refused: VenueAdminState | null;
  try {
    refused = await getPrisma().$transaction(async (tx) => {
      await lockVenueRow(tx, owner.venueId);
      const venue = await tx.venue.findUnique({
        where: { id: owner.venueId },
        select: { id: true, name: true },
      });
      if (!venue) return formError("Venue not found.");
      if (confirmName !== venue.name) {
        return {
          status: "invalid",
          fieldErrors: { confirmName: "Type the venue name exactly to delete it" },
        };
      }

      const archivedAt = new Date();
      await tx.venue.update({ where: { id: owner.venueId }, data: { archivedAt } });
      await tx.auditLog.create({
        data: {
          venueId: owner.venueId,
          actorId: owner.userId,
          action: "venue.deleted",
          entityType: "Venue",
          entityId: owner.venueId,
          before: { name: venue.name },
          after: { archivedAt: archivedAt.toISOString() },
        },
      });
      return null;
    });
  } catch (error) {
    console.error("deleteVenue failed", error);
    return formError("Could not delete the venue. Please try again.");
  }
  if (refused) return refused;

  redirect("/dashboard");
}
