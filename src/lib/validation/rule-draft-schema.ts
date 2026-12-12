import { z } from "zod";
import { POOLING_RULE_TYPES, type PoolingRuleType } from "@/lib/split/pooling-rule";
import { MAX_SET_ASIDE_PERCENT, MIN_SET_ASIDE_PERCENT } from "@/lib/split/set-aside";
import { ID, stringValue } from "./shift-preview-schema";
import { pointsSchema } from "./staff-role-schema";

/** A rule draft as the builder's Approve form submits it, validated (#32). */
export interface RuleDraftInput {
  type: PoolingRuleType;
  /** Points per job-role id. */
  points: Record<string, number>;
  setAside: { staffRoleId: string; percent: number } | null;
}

/** Result of parsing the Approve form. */
export type RuleDraftParse =
  { success: true; data: RuleDraftInput } | { success: false; message: string };

const POINTS_KEY = /^points\.(.+)$/;
const MAX_ROLES = 100;

const ruleDraftSchema = z.object({
  type: z.enum(POOLING_RULE_TYPES, { error: "Choose a pooling rule" }),
  points: z
    .array(z.tuple([z.string().regex(ID, "Unknown job role"), pointsSchema]))
    .min(1, "The draft has no job roles")
    .max(MAX_ROLES, "Too many job roles"),
  setAside: z.union([
    z.object({ staffRoleId: z.literal(""), percent: z.literal("") }).transform(() => null),
    z
      .object({
        staffRoleId: z.string().regex(ID, "Unknown job role"),
        percent: z
          .string()
          .regex(/^\d{1,2}$/, "Enter a whole percentage")
          .transform(Number)
          .pipe(z.number().int().min(MIN_SET_ASIDE_PERCENT).max(MAX_SET_ASIDE_PERCENT)),
      })
      .transform(({ staffRoleId, percent }) => ({ staffRoleId, percent })),
  ]),
});

/**
 * Parses the builder's Approve form: `type`, `points.<staffRoleId>` for each job role, and
 * `setAsideRoleId` + `setAsidePercent` (both empty for no set-aside). Ids are checked here;
 * that they belong to the venue is checked on the server under the venue lock.
 */
export function parseRuleDraftForm(formData: FormData): RuleDraftParse {
  const points: [string, string][] = [];
  for (const [key, value] of formData.entries()) {
    const match = POINTS_KEY.exec(key);
    if (match) points.push([match[1], typeof value === "string" ? value : ""]);
  }
  const parsed = ruleDraftSchema.safeParse({
    type: formData.get("type"),
    points,
    setAside: {
      staffRoleId: stringValue(formData.get("setAsideRoleId")).trim(),
      percent: stringValue(formData.get("setAsidePercent")).trim(),
    },
  });
  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0]?.message ?? "Check the draft" };
  }
  return {
    success: true,
    data: {
      type: parsed.data.type,
      points: Object.fromEntries(parsed.data.points),
      setAside: parsed.data.setAside,
    },
  };
}
