import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CreateVenueForm } from "@/components/CreateVenueForm";
import { MySharesList } from "@/components/MySharesList";
import { ShareFilters } from "@/components/ShareFilters";
import { SharesPager } from "@/components/SharesPager";
import { TipHistory } from "@/components/TipHistory";
import { SignOutButton } from "@/components/SignOutButton";
import {
  parseShareFilter,
  parseSharePage,
  type RawSearchParams,
} from "@/lib/validation/share-filter-schema";
import { requireUser } from "@/server/auth/current-user";
import { countMyApprovedShares, listMyApprovedShares } from "@/server/shifts/my-shares";
import { listMyTipHistory } from "@/server/shifts/tip-history";
import { listMyVenues } from "@/server/venues/my-venues";

export const metadata: Metadata = {
  title: "Dashboard · TipFair",
};

export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <Suspense fallback={<p className="text-zinc-500">Loading your dashboard…</p>}>
        <Dashboard searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

/**
 * Reads the session and the URL's share filters (#72), so it streams in behind the Suspense
 * boundary (Cache Components). Invalid filters show their errors and leave the list unfiltered;
 * `page` (#74) picks which 50 shares to show.
 */
async function Dashboard({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const user = await requireUser();
  const params = await searchParams;
  const { filter, errors, values } = parseShareFilter(params);
  const { page, error: pageError } = parseSharePage(params);
  const [venues, shares, shareCount, history] = await Promise.all([
    listMyVenues(),
    listMyApprovedShares(filter, page),
    countMyApprovedShares(filter),
    listMyTipHistory(),
  ]);

  return (
    <>
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="text-zinc-600 dark:text-zinc-400">
            Signed in as {user.name ?? user.email ?? "you"}
          </p>
        </div>
        <SignOutButton />
      </header>
      <section aria-labelledby="venues-heading" className="flex flex-col gap-2">
        <h2 id="venues-heading" className="text-lg font-medium">
          Your venues
        </h2>
        {venues.length === 0 ? (
          <p className="text-zinc-600 dark:text-zinc-400">
            You are not a member of any venue yet. Create one below, or ask an owner for an invite.
          </p>
        ) : (
          <ul className="flex flex-col gap-1">
            {venues.map((venue) => (
              <li key={venue.venueId}>
                {venue.venueName} <span className="text-zinc-500">· {venue.role}</span>
                {venue.role !== "STAFF" && (
                  <>
                    {" · "}
                    <Link
                      href={`/venues/${venue.venueId}/members`}
                      aria-label={`Members of ${venue.venueName}`}
                      className="underline"
                    >
                      Members
                    </Link>
                    {" · "}
                    <Link
                      href={`/venues/${venue.venueId}/shifts/new`}
                      aria-label={`Enter a shift for ${venue.venueName}`}
                      className="underline"
                    >
                      Enter a shift
                    </Link>
                    {" · "}
                    <Link
                      href={`/venues/${venue.venueId}/shifts`}
                      aria-label={`Shifts for ${venue.venueName}`}
                      className="underline"
                    >
                      Shifts
                    </Link>
                    {" · "}
                    <Link
                      href={`/venues/${venue.venueId}/audit`}
                      aria-label={`Audit log for ${venue.venueName}`}
                      className="underline"
                    >
                      Audit log
                    </Link>
                    {" · "}
                    <Link
                      href={`/venues/${venue.venueId}/settings`}
                      aria-label={`Pooling settings for ${venue.venueName}`}
                      className="underline"
                    >
                      Pooling settings
                    </Link>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="shares-heading" className="flex flex-col gap-2">
        <h2 id="shares-heading" className="text-lg font-medium">
          Your shares
        </h2>
        <ShareFilters values={values} errors={errors} venues={venues} />
        <MySharesList shares={shares} filtered={Object.keys(filter).length > 0 || page > 1} />
        <SharesPager page={page} total={shareCount} values={values} error={pageError} />
      </section>
      <section aria-labelledby="history-heading" className="flex flex-col gap-2">
        <h2 id="history-heading" className="text-lg font-medium">
          Tip history
        </h2>
        <TipHistory weekly={history.weekly} monthly={history.monthly} />
      </section>
      <section aria-labelledby="create-venue-heading" className="flex flex-col gap-2">
        <h2 id="create-venue-heading" className="text-lg font-medium">
          Create a venue
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          You become its owner and can invite managers and staff.
        </p>
        <CreateVenueForm />
      </section>
    </>
  );
}
