"use server";

import { randomBytes } from "node:crypto";
import {
  formDataToShiftInput,
  shiftPreviewSchema,
  toFieldErrors,
} from "@/lib/validation/shift-preview-schema";
import { requireRole } from "./auth/require-role";
import type { PreviewState } from "./shift-preview-state";
import { accessErrorMessage, SHIFT_MANAGER_ROLES } from "./shifts/shift-access";
import { loadPoolingRuleType } from "./venues/pooling-rule";
import { listShiftRoster } from "./shifts/shift-roster";
import { previewFingerprint, splitErrorMessage, splitShift } from "./shifts/shift-split";
import { loadSetAside } from "./venues/set-aside";

/**
 * Previews a shift's split for the manager. Persists nothing; returns a random approval key that
 * approve saves on the shift, so a replayed approve saves nothing (#46).
 * OWNER or MANAGER of the submitted venue only; names and points come from the venue's roster.
 */
export async function previewShiftSplit(
  _prevState: PreviewState,
  formData: FormData,
): Promise<PreviewState> {
  const values = formDataToShiftInput(formData);

  let venueId: string;
  try {
    venueId = (await requireRole(values.venueId, SHIFT_MANAGER_ROLES)).venueId;
  } catch (error) {
    return { status: "invalid", values, fieldErrors: {}, formError: accessErrorMessage(error) };
  }

  const parsed = shiftPreviewSchema.safeParse(values);
  if (!parsed.success) {
    return { status: "invalid", values, fieldErrors: toFieldErrors(parsed.error) };
  }

  const [roster, rule, venueSetAside] = await Promise.all([
    listShiftRoster(venueId),
    loadPoolingRuleType(venueId),
    loadSetAside(venueId),
  ]);
  try {
    const { rows, setAside } = splitShift(roster, parsed.data, rule, venueSetAside);
    return {
      status: "ok",
      values,
      totalCents: parsed.data.totalCents,
      ruleType: rule,
      preview: previewFingerprint(rows, setAside),
      // Not stored here: approve saves it on the shift, so a replay finds it (#46).
      approvalKey: randomBytes(32).toString("base64url"),
      rows,
      ...(setAside && { setAside }),
    };
  } catch (error) {
    return { status: "invalid", values, fieldErrors: {}, formError: splitErrorMessage(error) };
  }
}
