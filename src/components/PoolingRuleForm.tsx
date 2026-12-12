"use client";

import { useActionState } from "react";
import {
  POOLING_RULE_LABELS,
  POOLING_RULE_TYPES,
  type PoolingRuleType,
} from "@/lib/split/pooling-rule";
import { savePoolingRule } from "@/server/venues/save-pooling-rule";
import { initialSettingsFormState } from "@/server/venues/settings-form-state";
import { FieldError } from "./form-fields";

export interface PoolingRuleFormProps {
  venueId: string;
  ruleType: PoolingRuleType;
  /** Id of the heading that names the radio group. */
  labelledBy: string;
}

/** Owner control: pick the venue's pooling rule type. */
export function PoolingRuleForm({
  venueId,
  ruleType,
  labelledBy,
}: PoolingRuleFormProps): React.JSX.Element {
  const [state, formAction, pending] = useActionState(
    savePoolingRule.bind(null, venueId),
    initialSettingsFormState,
  );
  const errors = state.status === "invalid" ? state.fieldErrors : {};

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <div role="radiogroup" aria-labelledby={labelledBy} className="flex flex-col gap-2">
        {POOLING_RULE_TYPES.map((type) => (
          <label key={type} className="flex items-start gap-2">
            <input
              type="radio"
              name="type"
              value={type}
              defaultChecked={type === ruleType}
              className="mt-1"
            />
            <span>
              <span className="font-medium">{POOLING_RULE_LABELS[type].label}</span>
              <span className="block text-sm text-zinc-600 dark:text-zinc-400">
                {POOLING_RULE_LABELS[type].description}
              </span>
            </span>
          </label>
        ))}
      </div>
      <FieldError name="type" errors={errors} />
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded bg-zinc-900 px-3 py-1 text-sm text-white dark:bg-zinc-100 dark:text-zinc-900"
        >
          Save rule
        </button>
        {state.status === "saved" && <span className="text-sm text-emerald-700">Rule saved</span>}
        {state.status === "invalid" && state.formError && (
          <span role="alert" className="text-sm text-red-700 dark:text-red-400">
            {state.formError}
          </span>
        )}
      </div>
    </form>
  );
}
