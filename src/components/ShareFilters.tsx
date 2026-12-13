import type { ShareFilterResult } from "@/lib/validation/share-filter-schema";

interface ShareFiltersProps {
  values: ShareFilterResult["values"];
  errors: ShareFilterResult["errors"];
  venues: { venueId: string; venueName: string }[];
}

/** Filters for "Your shares" (#72): a plain GET form, so the filters live in the URL. */
export function ShareFilters(props: ShareFiltersProps): React.JSX.Element {
  void props;
  return <form />;
}
