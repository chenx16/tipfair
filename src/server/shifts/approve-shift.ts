"use server";

import { poolingRuleSchema } from "@/lib/validation/pooling-rule-schema";
import { formDataToShiftInput, shiftPreviewSchema } from "@/lib/validation/shift-preview-schema";
import { z } from "zod";
import { requireRole } from "../auth/require-role";
import { getPrisma } from "../prisma";
import type { ApproveState } from "./approve-state";
import { ForbiddenError } from "../auth/role-guard";
import { accessErrorMessage, isShiftManagerRole, SHIFT_MANAGER_ROLES } from "./shift-access";
import { readPoolingRuleType } from "../venues/pooling-rule";
import { lockVenueRow } from "../venues/venue-lock";
import { readShiftRoster } from "./shift-roster";
import { previewFingerprint, splitErrorMessage, splitShift, type ShiftSplit } from "./shift-split";
import { readSetAside } from "../venues/set-aside";

/** The previewed split's fingerprint, sent back by the approve form. Only compared, never saved. */
const previewFingerprintSchema = z.string().min(1).max(20_000);

/**
 * Saves a previewed shift with its entries and shares as APPROVED. OWNER or MANAGER only.
 * The split is recomputed here from the venue's roster; nothing the client computed is trusted.
 * The client sends back the rule type it previewed under; if the venue's rule changed since, the
 * manager must preview again. It also sends back the previewed split's fingerprint; if the
 * recomputed split differs (e.g. a job role's points changed), the manager must preview again,
 * so the saved shares always match the table they checked (#61).
 */
export async function approveShift(_prev: ApproveState, formData: FormData): Promise<ApproveState> {
  const values = formDataToShiftInput(formData);

  let caller: { userId: string; venueId: string };
  try {
    caller = await requireRole(values.venueId, SHIFT_MANAGER_ROLES);
  } catch (error) {
    return { status: "error", message: accessErrorMessage(error) };
  }

  const parsed = shiftPreviewSchema.safeParse(values);
  const previewed = poolingRuleSchema.safeParse({ type: formData.get("ruleType") });
  const fingerprint = previewFingerprintSchema.safeParse(formData.get("preview"));
  if (!parsed.success || !previewed.success || !fingerprint.success) {
    return { status: "error", message: "Preview the shift again before approving" };
  }

  const submitted = parsed.data;
  const previewedRule = previewed.data.type;
  const previewedSplit = fingerprint.data;
  // One transaction under the venue lock: role, job-role and rule changes for this venue wait,
  // so the roster and rule read here are still current when the shift is saved (#61).
  return getPrisma().$transaction(async (tx): Promise<ApproveState> => {
    await lockVenueRow(tx, caller.venueId);
    // A role change commits only between transactions, so re-read the caller's role under the lock:
    // a manager demoted after requireRole cannot approve (#62 security review Low 2).
    const current = await tx.membership.findUnique({
      where: { userId_venueId: { userId: caller.userId, venueId: caller.venueId } },
      select: { role: true },
    });
    if (!current || !isShiftManagerRole(current.role)) {
      return { status: "error", message: accessErrorMessage(new ForbiddenError()) };
    }
    const [roster, rule, venueSetAside] = await Promise.all([
      readShiftRoster(tx, caller.venueId),
      readPoolingRuleType(tx, caller.venueId),
      readSetAside(tx, caller.venueId),
    ]);
    if (rule !== previewedRule) {
      return {
        status: "error",
        message: "The pooling rule changed since your preview. Preview the shift again.",
      };
    }
    let split: ShiftSplit;
    try {
      split = splitShift(roster, submitted, rule, venueSetAside);
    } catch (error) {
      return { status: "error", message: splitErrorMessage(error) };
    }
    const { rows, setAside } = split;
    // The fingerprint covers the set-aside too: a set-aside saved since the preview refuses (#32).
    if (previewFingerprint(rows, setAside) !== previewedSplit) {
      return {
        status: "error",
        message: "The split changed since your preview. Preview the shift again.",
      };
    }

    const shift = await tx.shift.create({
      data: {
        venueId: caller.venueId,
        date: new Date(`${submitted.date}T00:00:00.000Z`),
        totalCents: submitted.totalCents,
        ruleType: rule,
        setAsidePercent: setAside?.percent ?? null,
        status: "APPROVED",
        createdById: caller.userId,
        approvedById: caller.userId,
        approvedAt: new Date(),
        entries: {
          create: rows.map(({ membershipId, hours, points }) => ({
            membershipId,
            hours,
            points,
            inSetAside: setAside?.membershipIds.includes(membershipId) ?? false,
          })),
        },
        shares: {
          create: rows.map(({ membershipId, cents, leftoverCents }) => ({
            membershipId,
            amountCents: cents,
            leftoverCents,
          })),
        },
      },
      select: { id: true },
    });
    return { status: "approved", shiftId: shift.id };
  });
}
