"use server";

import { formDataToShiftInput, shiftPreviewSchema } from "@/lib/validation/shift-preview-schema";
import { requireRole } from "../auth/require-role";
import type { ApproveState } from "./approve-state";
import { accessErrorMessage, SHIFT_MANAGER_ROLES } from "./shift-access";
import { listShiftRoster } from "./shift-roster";
import { computeShiftSplit } from "./shift-split";

/**
 * Saves a previewed shift with its entries and shares as APPROVED. OWNER or MANAGER only.
 * The split is recomputed here from the venue's roster; nothing the client computed is trusted.
 */
export async function approveShift(_prev: ApproveState, formData: FormData): Promise<ApproveState> {
  const values = formDataToShiftInput(formData);

  let venueId: string;
  try {
    venueId = (await requireRole(values.venueId, SHIFT_MANAGER_ROLES)).venueId;
  } catch (error) {
    return { status: "error", message: accessErrorMessage(error) };
  }

  const parsed = shiftPreviewSchema.safeParse(values);
  if (!parsed.success) {
    return { status: "error", message: "Preview the shift again before approving" };
  }

  const roster = await listShiftRoster(venueId);
  try {
    computeShiftSplit(roster, parsed.data);
  } catch (error) {
    return { status: "error", message: splitErrorMessage(error) };
  }

  return { status: "idle" };
}

function splitErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Could not split the tips for this shift";
}
