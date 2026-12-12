import { z } from "zod";
import {
  entrySchema,
  formDataToShiftInput,
  ID,
  MAX_ENTRIES,
  refineUniqueMembers,
  stringValue,
  totalSchema,
  type ShiftRowValues,
} from "./shift-preview-schema";

/** Raw string values of the correction form, as submitted. */
export interface CorrectionFormValues {
  venueId: string;
  shiftId: string;
  total: string;
  entries: ShiftRowValues[];
  reason: string;
}

const previewFields = {
  venueId: z.string().regex(ID, "Unknown venue"),
  shiftId: z.string().regex(ID, "Unknown shift"),
  total: totalSchema,
  entries: z
    .array(entrySchema)
    .min(1, "Enter hours for each staff member")
    .max(MAX_ENTRIES, `A shift can have at most ${MAX_ENTRIES} staff members`),
};

const reasonSchema = z
  .string()
  .trim()
  .min(3, "Enter a reason for the correction (at least 3 characters)")
  .max(500, "Keep the reason under 500 characters");

/**
 * Validates a correction preview: ids, the new total (→ cents) and each member's hours. Names,
 * points and the rule come from the saved shift on the server, never from the client.
 */
export const correctionPreviewSchema = z
  .object(previewFields)
  .superRefine(({ entries }, ctx) => refineUniqueMembers(entries, ctx))
  .transform(({ venueId, shiftId, total, entries }) => ({
    venueId,
    shiftId,
    totalCents: total,
    entries,
  }));

/** A correction to save: the preview fields plus a required reason (3–500 characters). */
export const correctionSaveSchema = z
  .object({ ...previewFields, reason: reasonSchema })
  .superRefine(({ entries }, ctx) => refineUniqueMembers(entries, ctx))
  .transform(({ venueId, shiftId, total, entries, reason }) => ({
    venueId,
    shiftId,
    totalCents: total,
    entries,
    reason,
  }));

/** Rebuilds the correction form values from FormData. */
export function formDataToCorrectionInput(formData: FormData): CorrectionFormValues {
  const { venueId, total, entries } = formDataToShiftInput(formData);
  return {
    venueId,
    shiftId: stringValue(formData.get("shiftId")),
    total,
    entries,
    reason: stringValue(formData.get("reason")),
  };
}
