import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ShiftPreviewForm } from "@/components/ShiftPreviewForm";
import { POOLING_RULE_LABELS } from "@/lib/split/pooling-rule";
import { requireUser } from "@/server/auth/current-user";
import { ForbiddenError } from "@/server/auth/require-role";
import { listPoolStaff, type RosterMember } from "@/server/shifts/shift-roster";
import { loadPoolingRuleType } from "@/server/venues/pooling-rule";

export const metadata: Metadata = {
  title: "Enter a shift · TipFair",
  description: "Enter a shift's tips and hours, preview each staff member's share, then approve.",
};

export default function NewShiftPage({ params }: PageProps<"/venues/[venueId]/shifts/new">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <header className="flex flex-col gap-1">
        <Link href="/dashboard" className="text-sm text-zinc-600 underline dark:text-zinc-400">
          ← Dashboard
        </Link>
        <h1 className="text-2xl font-semibold">Enter a shift</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          Pick who worked, enter the pooled tips and their hours, and preview the split. Shares
          follow the venue&apos;s pooling rule. Staff see nothing until you approve.
        </p>
      </header>
      <Suspense fallback={<p className="text-zinc-500">Loading staff…</p>}>
        <NewShift params={params} />
      </Suspense>
    </main>
  );
}

/** Reads the session and params, so it streams in behind the Suspense boundary. */
async function NewShift({ params }: { params: Promise<{ venueId: string }> }) {
  await requireUser();
  const { venueId } = await params;
  const roster = await rosterOrNotFound(venueId);
  // The roster check above already refused anyone who is not OWNER or MANAGER here.
  const rule = POOLING_RULE_LABELS[await loadPoolingRuleType(venueId)];

  return (
    <>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        Pooling rule: <span className="font-medium">{rule.label}</span>. {rule.description}{" "}
        <Link href={`/venues/${venueId}/settings`} className="underline">
          Pooling settings
        </Link>
      </p>
      <ShiftPreviewForm venueId={venueId} roster={roster} defaultDate={todayIso()} />
    </>
  );
}

/** Not an OWNER or MANAGER of this venue: answer 404 so the page does not reveal the venue. */
async function rosterOrNotFound(venueId: string): Promise<RosterMember[]> {
  try {
    // Only staff who may share in the pool are offered (no managers, owners or supervisors, #27).
    return await listPoolStaff(venueId);
  } catch (error) {
    if (error instanceof ForbiddenError) notFound();
    throw error;
  }
}

/** Today's date (UTC) as YYYY-MM-DD; the manager can change it. */
function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
