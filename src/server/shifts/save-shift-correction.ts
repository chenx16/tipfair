"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import {
  correctionSaveSchema,
  formDataToCorrectionInput,
} from "@/lib/validation/shift-correction-schema";
import { toFieldErrors } from "@/lib/validation/shift-preview-schema";
import { requireRole } from "../auth/require-role";
import { ForbiddenError } from "../auth/role-guard";
import { getPrisma } from "../prisma";
import { lockVenueRow } from "../venues/venue-lock";
import type { CorrectionSaveState } from "./correction-state";
import { readSavedShift } from "./saved-shift";
import { accessErrorMessage, isShiftManagerRole, SHIFT_MANAGER_ROLES } from "./shift-access";
import {
  assertNotOwnShift,
  correctedSnapshot,
  recalculateShiftSplit,
  savedSnapshot,
} from "./shift-correction";
import { previewFingerprint, splitErrorMessage, type ShiftSplit } from "./shift-split";

/** Sent back by the form from the preview; only compared, never saved. */
const previewedSchema = z.object({
  preview: z.string().min(1).max(20_000),
  version: z.string().min(1).max(40),
});

const PREVIEW_AGAIN = "Preview the correction again before saving.";

/**
 * Saves a previewed correction of an approved shift and writes a `shift.corrected` AuditLog row
 * (who, before, after, reason) in the same transaction. OWNER or MANAGER only.
 * Runs under the venue lock and re-checks the caller's role there. The split is recomputed from
 * the saved shift (its own rule and points); the save is refused if the shift changed since the
 * preview (version) or the recomputed split differs from the previewed one (fingerprint).
 */
export async function saveShiftCorrection(
  _prev: CorrectionSaveState,
  formData: FormData,
): Promise<CorrectionSaveState> {
  const values = formDataToCorrectionInput(formData);

  let caller: { id: string; userId: string; venueId: string };
  try {
    caller = await requireRole(values.venueId, SHIFT_MANAGER_ROLES);
  } catch (error) {
    return { status: "error", message: accessErrorMessage(error) };
  }

  const parsed = correctionSaveSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields.",
      fieldErrors: toFieldErrors(parsed.error),
    };
  }
  const previewed = previewedSchema.safeParse({
    preview: formData.get("preview"),
    version: formData.get("version"),
  });
  if (!previewed.success) return { status: "error", message: PREVIEW_AGAIN };

  const correction = parsed.data;
  const state = await getPrisma().$transaction(async (tx): Promise<CorrectionSaveState> => {
    await lockVenueRow(tx, caller.venueId);
    const current = await tx.membership.findUnique({
      where: { userId_venueId: { userId: caller.userId, venueId: caller.venueId } },
      select: { role: true },
    });
    if (!current || !isShiftManagerRole(current.role)) {
      return { status: "error", message: accessErrorMessage(new ForbiddenError()) };
    }

    const saved = await readSavedShift(tx, caller.venueId, correction.shiftId);
    if (!saved) return { status: "error", message: "Shift not found." };
    if (saved.version !== previewed.data.version) {
      return {
        status: "error",
        message: "This shift changed since your preview. Preview the correction again.",
      };
    }

    let split: ShiftSplit;
    try {
      // Nobody corrects a shift they worked on, e.g. a member promoted to MANAGER since.
      assertNotOwnShift(saved, caller.id);
      split = recalculateShiftSplit(saved, correction);
    } catch (error) {
      return { status: "error", message: splitErrorMessage(error) };
    }
    const { rows } = split;
    if (previewFingerprint(rows, split.setAside) !== previewed.data.preview) {
      return {
        status: "error",
        message: "The split changed since your preview. Preview the correction again.",
      };
    }

    const before = savedSnapshot(saved);
    const after = correctedSnapshot(correction.totalCents, rows, split.setAside);
    if (JSON.stringify(before) === JSON.stringify(after)) {
      return { status: "error", message: "Nothing changed: edit the total or hours first." };
    }

    // Built field by field from the parsed form and the recomputed split (A04).
    await tx.shift.update({ where: { id: saved.id }, data: { totalCents: correction.totalCents } });
    for (const row of rows) {
      const key = { shiftId_membershipId: { shiftId: saved.id, membershipId: row.membershipId } };
      await tx.shiftEntry.update({ where: key, data: { hours: row.hours } });
      await tx.shiftShare.update({
        where: key,
        data: { amountCents: row.cents, leftoverCents: row.leftoverCents },
      });
    }
    await tx.auditLog.create({
      data: {
        venueId: caller.venueId,
        actorId: caller.userId,
        action: "shift.corrected",
        entityType: "Shift",
        entityId: saved.id,
        before,
        after,
        reason: correction.reason,
      },
    });
    return { status: "saved" };
  });

  if (state.status === "saved") refresh();
  return state;
}
