import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CorrectShiftForm } from "@/components/CorrectShiftForm";
import { formatCents } from "@/lib/money/money";
import { POOLING_RULE_LABELS } from "@/lib/split/pooling-rule";
import { ID } from "@/lib/validation/shift-preview-schema";
import { requireUser } from "@/server/auth/current-user";
import { ForbiddenError } from "@/server/auth/require-role";
import { loadSavedShift } from "@/server/shifts/saved-shift";
import type { SavedShift } from "@/server/shifts/shift-correction";

export const metadata: Metadata = {
  title: "Correct a shift · TipFair",
  description:
    "Correct an approved shift's tips or hours; the change is recorded in the audit log.",
};

export default function CorrectShiftPage({
  params,
}: PageProps<"/venues/[venueId]/shifts/[shiftId]/correct">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <Suspense fallback={<p className="text-zinc-500">Loading shift…</p>}>
        <CorrectShift params={params} />
      </Suspense>
    </main>
  );
}

/** Reads the session and params, so it streams in behind the Suspense boundary. */
async function CorrectShift({ params }: { params: Promise<{ venueId: string; shiftId: string }> }) {
  await requireUser();
  const { venueId, shiftId } = await params;
  const shift = await shiftOrNotFound(venueId, shiftId);

  return (
    <>
      <header className="flex flex-col gap-1">
        <Link
          href={`/venues/${venueId}/shifts`}
          className="text-sm text-zinc-600 underline dark:text-zinc-400"
        >
          ← Approved shifts
        </Link>
        <h1 className="text-2xl font-semibold">Correct the {shift.date} shift</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          Approved total: {formatCents(shift.totalCents)}.{" "}
          {shift.ruleType && <>Split by: {POOLING_RULE_LABELS[shift.ruleType].label}. </>}
          Edit the total or hours, preview the new split, then save it with a reason. The correction
          is recorded in the audit log.
        </p>
      </header>
      {shift.ruleType ? (
        <CorrectShiftForm venueId={venueId} shift={shift} />
      ) : (
        <p role="alert" className="rounded border border-amber-600 p-3">
          This shift was approved before pooling rules were recorded, so it can&apos;t be corrected.
        </p>
      )}
    </>
  );
}

/** Not an OWNER or MANAGER of this venue, or no such approved shift here: answer 404. */
async function shiftOrNotFound(venueId: string, shiftId: string): Promise<SavedShift> {
  if (!ID.test(shiftId)) notFound();
  let shift: SavedShift | null;
  try {
    shift = await loadSavedShift(venueId, shiftId);
  } catch (error) {
    if (error instanceof ForbiddenError) notFound();
    throw error;
  }
  if (!shift) notFound();
  return shift;
}
