"use server";

import { refresh } from "next/cache";
import { poolingRuleSchema } from "@/lib/validation/pooling-rule-schema";
import { toFieldErrors } from "@/lib/validation/shift-preview-schema";
import { requireRole } from "../auth/require-role";
import type { Membership } from "../generated/prisma/client";
import { getPrisma } from "../prisma";
import { settingsAccessError } from "./settings-access";
import { lockVenueRow } from "./venue-lock";
import type { SettingsFormState } from "./settings-form-state";

/**
 * Owner-only: saves the venue's pooling rule type and writes an AuditLog row, since the rule
 * decides everyone's share. `venueId` is bound by the page but still comes from the client, so
 * the write uses the venue requireRole returned. An unchanged type writes nothing.
 */
export async function savePoolingRule(
  venueId: string,
  _prevState: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  let owner: Membership;
  try {
    owner = await requireRole(venueId, ["OWNER"]);
  } catch (error) {
    return settingsAccessError(error);
  }

  const parsed = poolingRuleSchema.safeParse({ type: formData.get("type") });
  if (!parsed.success) return { status: "invalid", fieldErrors: toFieldErrors(parsed.error) };
  const { type } = parsed.data;

  try {
    await getPrisma().$transaction(async (tx) => {
      await lockVenueRow(tx, owner.venueId);
      const current = await tx.poolingRule.findUnique({
        where: { venueId: owner.venueId },
        select: { type: true },
      });
      if (current?.type === type) return;

      await tx.poolingRule.upsert({
        where: { venueId: owner.venueId },
        create: { venueId: owner.venueId, type },
        update: { type },
      });
      await tx.auditLog.create({
        data: {
          venueId: owner.venueId,
          actorId: owner.userId,
          action: "pooling_rule.changed",
          entityType: "PoolingRule",
          entityId: owner.venueId,
          before: { type: current?.type ?? null },
          after: { type },
        },
      });
    });
  } catch (error) {
    console.error("savePoolingRule failed", error);
    return {
      status: "invalid",
      fieldErrors: {},
      formError: "Could not save the pooling rule. Please try again.",
    };
  }

  refresh();
  return { status: "saved" };
}
