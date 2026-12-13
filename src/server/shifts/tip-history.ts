import {
  nextPeriodStart,
  oldestPeriodStart,
  periodTotals,
  type PeriodTotal,
} from "@/lib/history/tip-history";
import { requireUser } from "../auth/current-user";
import { getPrisma } from "../prisma";

/** A staff member's tip history: totals by week and by month, newest first. */
export interface MyTipHistory {
  weekly: PeriodTotal[];
  monthly: PeriodTotal[];
}

/**
 * The signed-in user's tip history (#30): their shares on APPROVED shifts, across all their
 * venues, totalled per venue by week (Monday start) and by month for the last HISTORY_PERIODS periods up
 * to today (UTC). The user id comes from the session, never from the client.
 */
export async function listMyTipHistory(): Promise<MyTipHistory> {
  const user = await requireUser();
  const today = new Date().toISOString().slice(0, 10);
  const oldest = [oldestPeriodStart("week", today), oldestPeriodStart("month", today)].sort()[0];
  // Exclusive end: shares dated after the current week and month are never shown, so not read.
  const end = [nextPeriodStart("week", today), nextPeriodStart("month", today)].sort()[1];

  const shares = await getPrisma().shiftShare.findMany({
    where: {
      membership: { userId: user.id },
      shift: {
        status: "APPROVED",
        date: {
          gte: new Date(`${oldest}T00:00:00.000Z`),
          lt: new Date(`${end}T00:00:00.000Z`),
        },
      },
    },
    select: {
      amountCents: true,
      shift: { select: { date: true, venue: { select: { id: true, name: true } } } },
    },
  });
  const dated = shares.map(({ amountCents, shift }) => ({
    date: shift.date.toISOString().slice(0, 10),
    amountCents,
    venueId: shift.venue.id,
    venueName: shift.venue.name,
  }));

  return {
    weekly: periodTotals(dated, "week", today),
    monthly: periodTotals(dated, "month", today),
  };
}

