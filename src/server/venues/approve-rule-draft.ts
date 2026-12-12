"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { settingsVersion } from "@/lib/rules/settings-version";
import { DEFAULT_POOLING_RULE } from "@/lib/split/pooling-rule";
import { parseRuleDraftForm } from "@/lib/validation/rule-draft-schema";
import { requireRole } from "../auth/require-role";
import type { Membership } from "../generated/prisma/client";
import { getPrisma } from "../prisma";
import { settingsAccessError } from "./settings-access";
import type { SettingsFormState } from "./settings-form-state";
import { lockVenueRow } from "./venue-lock";

/** Audit rows written by the builder say where the change came from. */
const AUDIT_REASON = "Rule builder";

const UNKNOWN_ROLE = "Unknown job role. Reload the builder and try again.";

const STALE_DRAFT =
  "The rule or job roles changed since you opened the builder. Reload it and try again.";

/** The settings version the builder started from (see settingsVersion); only compared. */
const versionSchema = z.string().min(1).max(20_000);

/** A refusal the form shows; nothing was written. */
class DraftRefused extends Error {}

/**
 * Owner-only (#32): saves a rule draft from the rule builder (rule type, job-role points and
 * set-aside) in one transaction under the venue lock, with an AuditLog row for each change.
 * Nothing is saved before the owner clicks Approve; an unchanged draft writes nothing.
 * Every job-role id comes from the client, so each must be one of this venue's roles (IDOR).
 */
export async function approveRuleDraft(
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

  const parsed = parseRuleDraftForm(formData);
  if (!parsed.success) return refusal(parsed.message);
  const draft = parsed.data;
  const version = versionSchema.safeParse(formData.get("version"));
  if (!version.success) return refusal(STALE_DRAFT);

  try {
    await getPrisma().$transaction(async (tx) => {
      await lockVenueRow(tx, owner.venueId);
      const roles = await tx.staffRole.findMany({
        where: { venueId: owner.venueId },
        select: { id: true, name: true, points: true, isSupervisor: true },
      });
      const byId = new Map(roles.map((role) => [role.id, role]));
      const current = await tx.poolingRule.findUnique({
        where: { venueId: owner.venueId },
        select: { type: true, setAsideStaffRoleId: true, setAsidePercent: true },
      });
      // The settings the owner's draft started from must still be the saved ones (Low 4).
      const savedSetAsideRole = current?.setAsideStaffRoleId
        ? byId.get(current.setAsideStaffRoleId)
        : undefined;
      const saved = settingsVersion({
        type: current?.type ?? DEFAULT_POOLING_RULE,
        setAside:
          savedSetAsideRole && !savedSetAsideRole.isSupervisor && current?.setAsidePercent != null
            ? { staffRoleId: savedSetAsideRole.id, percent: current.setAsidePercent }
            : null,
        roles: roles.map((role) => ({ id: role.id, points: role.points.toNumber() })),
      });
      if (saved !== version.data) throw new DraftRefused(STALE_DRAFT);
      if (Object.keys(draft.points).some((id) => !byId.has(id))) {
        throw new DraftRefused(UNKNOWN_ROLE);
      }
      if (draft.setAside) {
        const role = byId.get(draft.setAside.staffRoleId);
        if (!role) throw new DraftRefused(UNKNOWN_ROLE);
        if (role.isSupervisor) {
          throw new DraftRefused(`${role.name} is a supervisor role and gets no share.`);
        }
      }

      for (const [id, points] of Object.entries(draft.points)) {
        const role = byId.get(id)!;
        const before = {
          name: role.name,
          points: role.points.toNumber(),
          isSupervisor: role.isSupervisor,
        };
        if (before.points === points) continue;
        await tx.staffRole.update({ where: { id }, data: { points } });
        await tx.auditLog.create({
          data: {
            venueId: owner.venueId,
            actorId: owner.userId,
            action: "staff_role.updated",
            entityType: "StaffRole",
            entityId: id,
            before,
            after: { ...before, points },
            reason: AUDIT_REASON,
          },
        });
      }

      const before = {
        type: current?.type ?? null,
        setAside:
          current?.setAsideStaffRoleId && current.setAsidePercent !== null
            ? { staffRoleId: current.setAsideStaffRoleId, percent: current.setAsidePercent }
            : null,
      };
      const after = { type: draft.type, setAside: draft.setAside };
      if (JSON.stringify(before) === JSON.stringify(after)) return;

      // Built field by field from the parsed draft, never the request body (A04).
      const fields = {
        type: draft.type,
        setAsideStaffRoleId: draft.setAside?.staffRoleId ?? null,
        setAsidePercent: draft.setAside?.percent ?? null,
      };
      await tx.poolingRule.upsert({
        where: { venueId: owner.venueId },
        create: { venueId: owner.venueId, ...fields },
        update: fields,
      });
      await tx.auditLog.create({
        data: {
          venueId: owner.venueId,
          actorId: owner.userId,
          action: "pooling_rule.changed",
          entityType: "PoolingRule",
          entityId: owner.venueId,
          before,
          after,
          reason: AUDIT_REASON,
        },
      });
    });
  } catch (error) {
    if (error instanceof DraftRefused) return refusal(error.message);
    console.error("approveRuleDraft failed", error);
    return refusal("Could not save the rule. Please try again.");
  }

  refresh();
  return { status: "saved" };
}

function refusal(formError: string): SettingsFormState {
  return { status: "invalid", fieldErrors: {}, formError };
}
