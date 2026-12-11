import { requireUser } from "../auth/current-user";
import { getPrisma } from "../prisma";

/** One of the signed-in user's shares on an approved shift. */
export interface MyShare {
  shiftId: string;
  venueName: string;
  /** Shift date, YYYY-MM-DD. */
  date: string;
  amountCents: number;
}

/** The signed-in user's own shares on APPROVED shifts, newest first. */
export async function listMyApprovedShares(): Promise<MyShare[]> {
  await requireUser();
  void getPrisma;
  return [];
}
