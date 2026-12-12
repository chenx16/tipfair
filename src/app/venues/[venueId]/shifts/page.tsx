import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ShiftsList } from "@/components/ShiftsList";
import { requireUser } from "@/server/auth/current-user";
import { ForbiddenError } from "@/server/auth/require-role";
import { listVenueShifts, type VenueShift } from "@/server/shifts/list-venue-shifts";

export const metadata: Metadata = {
  title: "Shifts · TipFair",
  description: "The venue's approved shifts; correct one if its tips or hours were wrong.",
};

export default function ShiftsPage({ params }: PageProps<"/venues/[venueId]/shifts">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <header className="flex flex-col gap-1">
        <Link href="/dashboard" className="text-sm text-zinc-600 underline dark:text-zinc-400">
          ← Dashboard
        </Link>
        <h1 className="text-2xl font-semibold">Approved shifts</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          Correct a shift if its tips or hours were wrong. Every correction is recorded in the audit
          log.
        </p>
      </header>
      <Suspense fallback={<p className="text-zinc-500">Loading shifts…</p>}>
        <Shifts params={params} />
      </Suspense>
    </main>
  );
}

/** Reads the session and params, so it streams in behind the Suspense boundary. */
async function Shifts({ params }: { params: Promise<{ venueId: string }> }) {
  await requireUser();
  const { venueId } = await params;
  const shifts = await shiftsOrNotFound(venueId);

  return (
    <>
      <p className="text-sm">
        <Link href={`/venues/${venueId}/shifts/new`} className="underline">
          Enter a shift
        </Link>
        {" · "}
        <Link href={`/venues/${venueId}/audit`} className="underline">
          Audit log
        </Link>
      </p>
      <ShiftsList venueId={venueId} shifts={shifts} />
    </>
  );
}

/** Not an OWNER or MANAGER of this venue: answer 404 so the page does not reveal the venue. */
async function shiftsOrNotFound(venueId: string): Promise<VenueShift[]> {
  try {
    return await listVenueShifts(venueId);
  } catch (error) {
    if (error instanceof ForbiddenError) notFound();
    throw error;
  }
}
