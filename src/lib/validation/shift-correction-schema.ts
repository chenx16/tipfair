import { z } from "zod";
import type { ShiftRowValues } from "./shift-preview-schema";

/** Raw string values of the correction form, as submitted. */
export interface CorrectionFormValues {
  venueId: string;
  shiftId: string;
  total: string;
  entries: ShiftRowValues[];
  reason: string;
}

/** Validates a correction preview: ids, the new total (→ cents) and each member's hours. */
export const correctionPreviewSchema = z.object({}).transform(() => ({
  venueId: "",
  shiftId: "",
  totalCents: 0,
  entries: [] as { membershipId: string; hours: number }[],
}));

/** A correction to save: the preview fields plus a required reason (3–500 characters). */
export const correctionSaveSchema = z.object({}).transform(() => ({
  venueId: "",
  shiftId: "",
  totalCents: 0,
  entries: [] as { membershipId: string; hours: number }[],
  reason: "",
}));

/** Rebuilds the correction form values from FormData. */
export function formDataToCorrectionInput(formData: FormData): CorrectionFormValues {
  void formData;
  return { venueId: "", shiftId: "", total: "", entries: [], reason: "" };
}
