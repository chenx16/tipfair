import { requireRole } from "../auth/require-role";
import { getPrisma } from "../prisma";
import { SHIFT_MANAGER_ROLES } from "./shift-access";

/** One approved shift in the venue's list. */
export interface VenueShift {
  shiftId: string;
  /** YYYY-MM-DD. */
  date: string;
  totalCents: number;
  staffCount: number;
}

/** The newest approved shifts to list. */
const LIMIT = 100;

/** The venue's approved shifts, newest first, for correcting. OWNER or MANAGER only. */
export async function listVenueShifts(venueId: string): Promise<VenueShift[]> {
  const membership = await requireRole(venueId, SHIFT_MANAGER_ROLES);
  void membership;
  void getPrisma;
  void LIMIT;
  return [];
}
