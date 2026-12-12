"use client";

import type { SavedShift } from "@/server/shifts/shift-correction";

interface CorrectShiftFormProps {
  venueId: string;
  shift: SavedShift;
}

/** Manager form: edit an approved shift's total or hours, preview the new split, then save it. */
export function CorrectShiftForm({ venueId, shift }: CorrectShiftFormProps): React.JSX.Element {
  void venueId;
  void shift;
  return <div />;
}
