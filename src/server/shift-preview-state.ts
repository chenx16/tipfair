import type { PoolingRuleType } from "@/lib/split/pooling-rule";
import type { Role } from "@/lib/split/split-tips";
import type { AppliedSetAside } from "./shifts/shift-split";
import type { ShiftFormValues } from "@/lib/validation/shift-preview-schema";

/** One row of the preview table. Share is in integer cents. */
export interface PreviewRow {
  /** The venue membership that receives this share. */
  membershipId: string;
  name: string;
  role: Role;
  hours: number;
  points: number;
  cents: number;
  /** 1 if this share got a cent left over after rounding down, else 0 (#28). */
  leftoverCents: number;
}

/** State returned by the `previewShiftSplit` server action to `useActionState`. */
export type PreviewState =
  | { status: "idle" }
  | {
      status: "invalid";
      values: ShiftFormValues;
      /** Keyed by form field name, e.g. "total" or "entries.1.hours". */
      fieldErrors: Record<string, string>;
      /** A whole-form error, e.g. access refused or a member not on the venue's staff. */
      formError?: string;
    }
  | {
      status: "ok";
      values: ShiftFormValues;
      totalCents: number;
      /** The venue's pooling rule this preview used; approve refuses if it has changed. */
      ruleType: PoolingRuleType;
      /** previewFingerprint of the rows; approve refuses if its recomputed split differs (#61). */
      preview: string;
      /** Random key approve saves on the shift, so a replayed approve saves nothing (#46). */
      approvalKey: string;
      rows: PreviewRow[];
      /** The venue's set-aside, when it applied to this split (#32); absent otherwise. */
      setAside?: AppliedSetAside;
    };

export const initialPreviewState: PreviewState = { status: "idle" };
