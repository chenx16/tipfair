import Link from "next/link";
import { formatCents } from "@/lib/money/money";
import type { VenueShift } from "@/server/shifts/list-venue-shifts";

interface ShiftsListProps {
  venueId: string;
  shifts: VenueShift[];
}

/** The venue's approved shifts, each with a link to correct it (#31). */
export function ShiftsList({ venueId, shifts }: ShiftsListProps): React.JSX.Element {
  if (shifts.length === 0) {
    return <p className="text-zinc-600 dark:text-zinc-400">No approved shifts yet.</p>;
  }

  return (
    <table className="w-full border-collapse text-left text-sm">
      <caption className="sr-only">Approved shifts</caption>
      <thead>
        <tr className="border-b border-zinc-300 dark:border-zinc-700">
          <th scope="col" className="py-2 pr-4">
            Date
          </th>
          <th scope="col" className="py-2 pr-4 text-right">
            Total tips
          </th>
          <th scope="col" className="py-2 pr-4 text-right">
            Staff
          </th>
          <th scope="col" className="py-2">
            <span className="sr-only">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {shifts.map((shift) => (
          <tr key={shift.shiftId} className="border-b border-zinc-200 dark:border-zinc-800">
            <td className="py-2 pr-4 tabular-nums">{shift.date}</td>
            <td className="py-2 pr-4 text-right tabular-nums">{formatCents(shift.totalCents)}</td>
            <td className="py-2 pr-4 text-right tabular-nums">{shift.staffCount}</td>
            <td className="py-2 text-right">
              <Link
                href={`/venues/${venueId}/shifts/${shift.shiftId}/correct`}
                aria-label={`Correct the ${shift.date} shift`}
                className="underline"
              >
                Correct
              </Link>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
