import type { SavedShift } from "./shift-correction";
import { recalculateShift } from "./shift-correction";
import { previewFingerprint } from "./shift-split";

/** Sam Server 6h × 1.0 and Ben Busser 4h × 0.5, $100.00 → 7500 / 2500 (test data). */
export function savedShift(overrides: Partial<SavedShift> = {}): SavedShift {
  return {
    id: "shift-1",
    date: "2026-12-11",
    totalCents: 10000,
    ruleType: "HOURS_X_POINTS",
    setAsidePercent: null,
    version: "2026-12-11T20:00:00.000Z",
    entries: [
      {
        membershipId: "m-sam",
        name: "Sam Server",
        hours: 6,
        points: 1,
        cents: 7500,
        inSetAside: false,
      },
      {
        membershipId: "m-ben",
        name: "Ben Busser",
        hours: 4,
        points: 0.5,
        cents: 2500,
        inSetAside: false,
      },
    ],
    ...overrides,
  };
}

/** A correction form: Ben's hours and the total changed, plus optional extras. */
export function correctionForm(
  fields: {
    total?: string;
    benHours?: string;
    reason?: string;
    shiftId?: string;
    venueId?: string;
  } = {},
  extra: Record<string, string> = {},
): FormData {
  const form = new FormData();
  form.set("venueId", fields.venueId ?? "venue-a");
  form.set("shiftId", fields.shiftId ?? "shift-1");
  form.set("total", fields.total ?? "90.00");
  form.set("entries.0.membershipId", "m-sam");
  form.set("entries.0.hours", "6");
  form.set("entries.1.membershipId", "m-ben");
  form.set("entries.1.hours", fields.benHours ?? "6");
  form.set("reason", fields.reason ?? "Ben stayed until close");
  for (const [key, value] of Object.entries(extra)) form.set(key, value);
  return form;
}

/** The fingerprint a preview of `form`'s total and hours returns for `saved`. */
export function fingerprintFor(saved: SavedShift, totalCents: number, benHours: number): string {
  return previewFingerprint(
    recalculateShift(saved, {
      totalCents,
      entries: [
        { membershipId: "m-sam", hours: 6 },
        { membershipId: "m-ben", hours: benHours },
      ],
    }),
  );
}
