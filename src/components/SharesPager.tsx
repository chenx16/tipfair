import Link from "next/link";
import { SHARES_PAGE_SIZE, type ShareFilterResult } from "@/lib/validation/share-filter-schema";

interface SharesPagerProps {
  /** The 1-based page shown. */
  page: number;
  /** How many shares match the current filters. */
  total: number;
  /** The current filter values, kept in the page links. */
  values: ShareFilterResult["values"];
  /** A message about an invalid page param. */
  error?: string;
}

/** Where "Your shares" stands and links to newer and older pages (#74). */
export function SharesPager({
  page,
  total,
  values,
  error,
}: SharesPagerProps): React.JSX.Element | null {
  const first = (page - 1) * SHARES_PAGE_SIZE + 1;
  const last = Math.min(page * SHARES_PAGE_SIZE, total);
  const pastEnd = page > 1 && first > total;
  if (!error && !pastEnd && page === 1 && total <= SHARES_PAGE_SIZE) return null;

  return (
    <nav aria-label="Pages of your shares" className="flex flex-col gap-1 text-sm">
      {error && <p className="text-red-700 dark:text-red-400">{error}</p>}
      {pastEnd ? (
        <p className="text-zinc-600 dark:text-zinc-400">
          There are no shares on page {page}.{" "}
          <Link href={pageHref(values, 1)} className="underline">
            Back to the newest shares
          </Link>
        </p>
      ) : (
        total > SHARES_PAGE_SIZE && (
          <div className="flex flex-wrap items-center gap-4">
            <p className="text-zinc-600 dark:text-zinc-400">
              Showing {first}–{last} of {total} shares.
            </p>
            {page > 1 && (
              <Link href={pageHref(values, page - 1)} className="underline">
                ← Newer shares
              </Link>
            )}
            {last < total && (
              <Link href={pageHref(values, page + 1)} className="underline">
                Older shares →
              </Link>
            )}
          </div>
        )
      )}
    </nav>
  );
}

/** The dashboard URL for `page`, keeping the filters that are set (page 1 has no page param). */
function pageHref(values: ShareFilterResult["values"], page: number): string {
  const params = new URLSearchParams();
  for (const [field, value] of Object.entries(values)) {
    if (value !== "") params.set(field, value);
  }
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/dashboard?${query}` : "/dashboard";
}
