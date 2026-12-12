"use server";

import { poolingRuleSchema } from "@/lib/validation/pooling-rule-schema";
import { formDataToShiftInput, shiftPreviewSchema } from "@/lib/validation/shift-preview-schema";
import { requireRole } from "../auth/require-role";
import { getPrisma } from "../prisma";
import type { PreviewRow } from "../shift-preview-state";
import type { ApproveState } from "./approve-state";
import { accessErrorMessage, SHIFT_MANAGER_ROLES } from "./shift-access";
import { loadPoolingRuleType } from "../venues/pooling-rule";
import { listShiftRoster } from "./shift-roster";
import { computeShiftSplit, splitErrorMessage } from "./shift-split";

/**
 * Saves a previewed shift with its entries and shares as APPROVED. OWNER or MANAGER only.
 * The split is recomputed here from the venue's roster; nothing the client computed is trusted.
 * The client sends back the rule type it previewed under; if the venue's rule changed since, the
 * manager must preview again, so the saved shares always match the table they checked.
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
  if (!parsed.success || !previewed.success) {
    return { status: "error", message: "Preview the shift again before approving" };
  }

  const [roster, rule] = await Promise.all([
    listShiftRoster(caller.venueId),
    loadPoolingRuleType(caller.venueId),
  ]);
  if (rule !== previewed.data.type) {
    return {
      status: "error",
      message: "The pooling rule changed since your preview. Preview the shift again.",
    };
  }
  let rows: PreviewRow[];
  try {
    rows = computeShiftSplit(roster, parsed.data, rule);
  } catch (error) {
    return { status: "error", message: splitErrorMessage(error) };
  }

  const shift = await getPrisma().shift.create({
    data: {
      venueId: caller.venueId,
      date: new Date(`${parsed.data.date}T00:00:00.000Z`),
      totalCents: parsed.data.totalCents,
      status: "APPROVED",
      createdById: caller.userId,
      approvedById: caller.userId,
      approvedAt: new Date(),
      entries: {
        create: rows.map(({ membershipId, hours, points }) => ({ membershipId, hours, points })),
      },
      shares: {
        create: rows.map(({ membershipId, cents }) => ({ membershipId, amountCents: cents })),
      },
    },
    select: { id: true },
  });
  return { status: "approved", shiftId: shift.id };
}
