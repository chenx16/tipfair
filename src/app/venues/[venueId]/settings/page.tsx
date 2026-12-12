import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PoolingSettings } from "@/components/PoolingSettings";
import { requireUser } from "@/server/auth/current-user";
import { getVenueSettingsPage } from "@/server/venues/venue-settings";

export const metadata: Metadata = {
  title: "Pooling settings · TipFair",
};

export default function SettingsPage({ params }: PageProps<"/venues/[venueId]/settings">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-10">
      <Link href="/dashboard" className="text-sm text-zinc-600 hover:underline dark:text-zinc-400">
        ← Dashboard
      </Link>
      <Suspense fallback={<p className="text-zinc-500">Loading settings…</p>}>
        <Settings params={params} />
      </Suspense>
    </main>
  );
}

/** Reads the session and the venue, so it streams in behind the Suspense boundary. */
async function Settings({ params }: { params: Promise<{ venueId: string }> }) {
  await requireUser();
  const { venueId } = await params;
  const page = await getVenueSettingsPage(venueId);

  if (page.status === "forbidden") {
    return (
      <section className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Not allowed</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          Only this venue&apos;s owner and managers can open its pooling settings.
        </p>
      </section>
    );
  }

  const { data } = page;
  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{data.venueName} · Pooling settings</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          How this venue splits its tip pool. Managers and owners never get a share.
        </p>
      </header>
      <PoolingSettings data={data} />
    </>
  );
}
