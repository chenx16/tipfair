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
  const shift = await db.shift.findFirst({
    where: { id: shiftId, venueId, status: "APPROVED" },
    select: {
      id: true,
      date: true,
      totalCents: true,
      ruleType: true,
      setAsidePercent: true,
      updatedAt: true,
      entries: {
        select: {
          membershipId: true,
          hours: true,
          points: true,
          inSetAside: true,
          membership: { select: { user: { select: { name: true, email: true } } } },
        },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      },
      shares: { select: { membershipId: true, amountCents: true } },
    },
  });
  if (!shift) return null;

  const cents = new Map(shift.shares.map((share) => [share.membershipId, share.amountCents]));
  return {
    id: shift.id,
    date: shift.date.toISOString().slice(0, 10),
    totalCents: shift.totalCents,
    ruleType: shift.ruleType,
    setAsidePercent: shift.setAsidePercent,
    version: shift.updatedAt.toISOString(),
    entries: shift.entries.map((entry) => ({
      membershipId: entry.membershipId,
      name: entry.membership.user.name ?? entry.membership.user.email,
      hours: entry.hours.toNumber(),
      points: entry.points.toNumber(),
      cents: cents.get(entry.membershipId) ?? 0,
      inSetAside: entry.inSetAside,
    })),
  };
}

/** An approved shift of the venue for the correction page. OWNER or MANAGER only. */
export async function loadSavedShift(venueId: string, shiftId: string): Promise<SavedShift | null> {
  const membership = await requireRole(venueId, SHIFT_MANAGER_ROLES);
  return readSavedShift(getPrisma(), membership.venueId, shiftId);
}
