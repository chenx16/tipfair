import type { CorrectionFormValues } from "@/lib/validation/shift-correction-schema";
import type { PreviewRow } from "../shift-preview-state";

/** State returned by `previewShiftCorrection` to `useActionState`. */
export type CorrectionPreviewState =
  | { status: "idle" }
  | {
      status: "invalid";
      values: CorrectionFormValues;
      /** Keyed by form field name, e.g. "total" or "entries.1.hours". */
      fieldErrors: Record<string, string>;
      formError?: string;
    }
  | {
      status: "ok";
      values: CorrectionFormValues;
      totalCents: number;
      /** previewFingerprint of the rows; save refuses if its recomputed split differs. */
      preview: string;
      /** The shift's version (updatedAt) previewed; save refuses if the shift changed since. */
      version: string;
      rows: PreviewRow[];
    };

export const initialCorrectionPreviewState: CorrectionPreviewState = { status: "idle" };

/** State returned by `saveShiftCorrection` to `useActionState`. */
export type CorrectionSaveState =
  | { status: "idle" }
  | { status: "error"; message: string; fieldErrors?: Record<string, string> }
  | { status: "saved" };

export const initialCorrectionSaveState: CorrectionSaveState = { status: "idle" };
