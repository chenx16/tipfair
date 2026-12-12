import type { VenueShift } from "@/server/shifts/list-venue-shifts";

interface ShiftsListProps {
  venueId: string;
  shifts: VenueShift[];
}

/** The venue's approved shifts, each with a link to correct it (#31). */
export function ShiftsList({ venueId, shifts }: ShiftsListProps): React.JSX.Element {
  void venueId;
  void shifts;
  return <div />;
}
