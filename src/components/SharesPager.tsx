import type { ShareFilterResult } from "@/lib/validation/share-filter-schema";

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
export function SharesPager(props: SharesPagerProps): React.JSX.Element | null {
  void props;
  return null;
}
