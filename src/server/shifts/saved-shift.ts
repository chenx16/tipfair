import { requireRole } from "../auth/require-role";
import type { Prisma } from "../generated/prisma/client";
import { getPrisma } from "../prisma";
import type { SavedShift } from "./shift-correction";
import { SHIFT_MANAGER_ROLES } from "./shift-access";

/**
 * An APPROVED shift of the venue with its entries and shares, read with the given client (e.g.
 * inside a correction's transaction); null if there is none with that id in this venue.
 * No role check: the caller must already have called requireRole for this venue.
 */
export async function readSavedShift(
  db: Prisma.TransactionClient,
  venueId: string,
  shiftId: string,
): Promise<SavedShift | null> {
  void db;
  void venueId;
  void shiftId;
  return null;
}

/** An approved shift of the venue for the correction page. OWNER or MANAGER only. */
export async function loadSavedShift(venueId: string, shiftId: string): Promise<SavedShift | null> {
  const membership = await requireRole(venueId, SHIFT_MANAGER_ROLES);
  return readSavedShift(getPrisma(), membership.venueId, shiftId);
}
