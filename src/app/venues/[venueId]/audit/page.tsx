import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AuditLogTable } from "@/components/AuditLogTable";
import { AUDIT_LOG_LIMIT, listAuditLog, type AuditEntry } from "@/server/audit/list-audit-log";
import { requireUser } from "@/server/auth/current-user";
import { ForbiddenError } from "@/server/auth/require-role";

export const metadata: Metadata = {
  title: "Audit log · TipFair",
  description: "Every recorded change at the venue: shift corrections, roles and pooling rules.",
};

export default function AuditPage({ params }: PageProps<"/venues/[venueId]/audit">) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-10">
      <header className="flex flex-col gap-1">
        <Link href="/dashboard" className="text-sm text-zinc-600 underline dark:text-zinc-400">
          ← Dashboard
        </Link>
        <h1 className="text-2xl font-semibold">Audit log</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          Every recorded change at this venue, newest first (the latest {AUDIT_LOG_LIMIT}). Rows
          can&apos;t be edited or deleted.
        </p>
      </header>
      <Suspense fallback={<p className="text-zinc-500">Loading audit log…</p>}>
        <Audit params={params} />
      </Suspense>
    </main>
  );
}

/** Reads the session and params, so it streams in behind the Suspense boundary. */
async function Audit({ params }: { params: Promise<{ venueId: string }> }) {
  await requireUser();
  const { venueId } = await params;
  return <AuditLogTable entries={await entriesOrNotFound(venueId)} />;
}

/** Not an OWNER or MANAGER of this venue (e.g. STAFF): answer 404 without revealing the venue. */
async function entriesOrNotFound(venueId: string): Promise<AuditEntry[]> {
  try {
    return await listAuditLog(venueId);
  } catch (error) {
    if (error instanceof ForbiddenError) notFound();
    throw error;
  }
}
