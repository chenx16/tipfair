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
          <ul className="flex flex-col gap-3">
            {venues.map((venue) => (
              <li key={venue.venueId} className="venue-row">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900">{venue.venueName}</span>
                  <span className="role-badge" data-role={venue.role}>
                    {venue.role}
                  </span>
                </div>
                {venue.role !== "STAFF" && (
                  <nav aria-label={`${venue.venueName} pages`} className="flex flex-wrap gap-2">
                    {venueLinks(venue.venueId).map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        aria-label={`${link.ariaPrefix} ${venue.venueName}`}
                        className="chip-link"
                      >
                        {link.text}
                      </Link>
                    ))}
                  </nav>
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

/** The pages an owner or manager can open for a venue (labels keep the e2e link names). */
function venueLinks(venueId: string): { href: string; text: string; ariaPrefix: string }[] {
  return [
    {
      href: `/venues/${venueId}/shifts/new`,
      text: "Enter a shift",
      ariaPrefix: "Enter a shift for",
    },
    { href: `/venues/${venueId}/shifts`, text: "Shifts", ariaPrefix: "Shifts for" },
    { href: `/venues/${venueId}/members`, text: "Members", ariaPrefix: "Members of" },
    {
      href: `/venues/${venueId}/settings`,
      text: "Pooling settings",
      ariaPrefix: "Pooling settings for",
    },
    { href: `/venues/${venueId}/audit`, text: "Audit log", ariaPrefix: "Audit log for" },
  ];
}
