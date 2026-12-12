"use client";

import { useActionState, useMemo, useState } from "react";
import { formatCents } from "@/lib/money/money";
import {
  applyBlocks,
  applyTemplate,
  blockSentence,
  previewDraft,
  SAMPLE_TOTAL_CENTS,
  TEMPLATES,
  templateUnavailableReason,
  type BuilderRole,
  type RuleBlock,
  type RuleDraft,
  type TemplateId,
} from "@/lib/rules/rule-builder";
import { POOLING_RULE_LABELS } from "@/lib/split/pooling-rule";
import { approveRuleDraft } from "@/server/venues/approve-rule-draft";
import { initialSettingsFormState } from "@/server/venues/settings-form-state";

interface RuleBuilderProps {
  venueId: string;
  roles: BuilderRole[];
  /** The venue's saved settings: the builder starts from them. */
  current: RuleDraft;
  /** settingsVersion of `current`; approve refuses if the settings changed since (Low 4). */
  version: string;
}

type KeyedBlock = RuleBlock & { key: number };

const inputClass =
  "rounded border border-zinc-300 bg-transparent px-2 py-1 aria-[invalid=true]:border-red-600 dark:border-zinc-700";
const buttonClass =
  "rounded border border-zinc-300 px-3 py-1 text-sm disabled:opacity-50 aria-pressed:bg-zinc-900 aria-pressed:text-white dark:border-zinc-700 dark:aria-pressed:bg-zinc-100 dark:aria-pressed:text-zinc-900";

let nextKey = 0;

/**
 * Owner's rule builder (#32): pick a template, add plain-language sentences, watch the sample
 * shift preview, then Approve. Everything before Approve happens in the browser: nothing is
 * saved until the owner clicks it, and the server checks and audits the draft again.
 */
export function RuleBuilder({
  venueId,
  roles,
  current,
  version,
}: RuleBuilderProps): React.JSX.Element {
  const [template, setTemplate] = useState<TemplateId | null>(null);
  const [blocks, setBlocks] = useState<KeyedBlock[]>([]);
  const eligible = roles.filter((role) => !role.isSupervisor);

  const base = template ? applyTemplate(template, roles) : current;
  const { draft, errors } = applyBlocks(base, blocks, roles);
  const preview = useMemo(() => previewDraft(draft, roles), [draft, roles]);
  const hasErrors = Object.keys(errors).length > 0;

  function addBlock(kind: RuleBlock["kind"]): void {
    nextKey += 1;
    const first = eligible[0]?.id ?? "";
    const second = eligible[1]?.id ?? first;
    const block: KeyedBlock =
      kind === "ratio"
        ? { key: nextKey, kind, roleA: first, roleB: second, times: "2" }
        : { key: nextKey, kind, roleId: eligible[eligible.length - 1]?.id ?? "", percent: "10" };
    setBlocks((list) => [...list, block]);
  }

  function updateBlock(key: number, change: Partial<RuleBlock>): void {
    setBlocks((list) =>
      list.map((block) => (block.key === key ? ({ ...block, ...change } as KeyedBlock) : block)),
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-lg font-medium">1. Start from a template</legend>
        <div className="flex flex-wrap gap-2">
          {TEMPLATES.map((t) => {
            const reason = templateUnavailableReason(t.id, roles);
            return (
              <div key={t.id} className="flex flex-col gap-1">
                <button
                  type="button"
                  aria-pressed={template === t.id}
                  disabled={reason !== null}
                  onClick={() => setTemplate(t.id)}
                  className={buttonClass}
                  title={t.description}
                >
                  {t.label}
                </button>
                {reason && <span className="text-xs text-zinc-500">{reason}</span>}
              </div>
            );
          })}
        </div>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {template
            ? TEMPLATES.find((t) => t.id === template)?.description
            : "No template picked: starting from the venue's saved rule."}
        </p>
      </fieldset>

      <section aria-labelledby="sentences-heading" className="flex flex-col gap-3">
        <h2 id="sentences-heading" className="text-lg font-medium">
          2. Add sentences
        </h2>
        <ol className="flex flex-col gap-3">
          {blocks.map((block, i) => (
            <li key={block.key} className="flex flex-col gap-1">
              <BlockEditor
                index={i}
                block={block}
                roles={eligible}
                error={errors[i]}
                onChange={(change) => updateBlock(block.key, change)}
                onRemove={() => setBlocks((list) => list.filter((b) => b.key !== block.key))}
              />
              <p className="text-sm">
                <q>{blockSentence(block, roles)}</q>
              </p>
              {errors[i] && <p className="text-sm text-red-700 dark:text-red-400">{errors[i]}</p>}
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => addBlock("ratio")}
            disabled={eligible.length === 0}
            className={buttonClass}
          >
            Add a ratio sentence
          </button>
          <button
            type="button"
            onClick={() => addBlock("setAside")}
            disabled={eligible.length === 0}
            className={buttonClass}
          >
            Add a set-aside sentence
          </button>
        </div>
      </section>

      <section aria-labelledby="preview-heading" className="flex flex-col gap-3">
        <h2 id="preview-heading" className="text-lg font-medium">
          3. Check the preview
        </h2>
        <DraftSummary draft={draft} roles={roles} />
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Sample shift: {formatCents(SAMPLE_TOTAL_CENTS)} of tips, two people per job role (6h and
          4h).
        </p>
        <SampleTable preview={preview} percent={draft.setAside?.percent ?? null} />
      </section>

      <ApproveDraft venueId={venueId} draft={draft} version={version} disabled={hasErrors} />
    </div>
  );
}

interface BlockEditorProps {
  index: number;
  block: KeyedBlock;
  roles: BuilderRole[];
  error: string | undefined;
  onChange: (change: Partial<RuleBlock>) => void;
  onRemove: () => void;
}

function BlockEditor({
  index,
  block,
  roles,
  error,
  onChange,
  onRemove,
}: BlockEditorProps): React.JSX.Element {
  const label = `Sentence ${index + 1}`;
  const invalid = error ? true : undefined;
  const roleSelect = (name: string, value: string, field: string): React.JSX.Element => (
    <select
      aria-label={`${label} ${name}`}
      value={value}
      onChange={(event) => onChange({ [field]: event.target.value })}
      className={inputClass}
    >
      {roles.map((role) => (
        <option key={role.id} value={role.id}>
          {role.name}
        </option>
      ))}
    </select>
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      {block.kind === "ratio" ? (
        <>
          {roleSelect("first role", block.roleA, "roleA")}
          <span>gets</span>
          <input
            aria-label={`${label} times`}
            value={block.times}
            inputMode="decimal"
            onChange={(event) => onChange({ times: event.target.value })}
            aria-invalid={invalid}
            className={`${inputClass} w-16`}
          />
          <span>× what</span>
          {roleSelect("second role", block.roleB, "roleB")}
          <span>gets</span>
        </>
      ) : (
        <>
          {roleSelect("role", block.roleId, "roleId")}
          <span>keeps</span>
          <input
            aria-label={`${label} percent`}
            value={block.percent}
            inputMode="numeric"
            onChange={(event) => onChange({ percent: event.target.value })}
            aria-invalid={invalid}
            className={`${inputClass} w-16`}
          />
          <span>% of the tips</span>
        </>
      )}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove sentence ${index + 1}`}
        className="text-sm text-zinc-600 hover:text-red-700 dark:text-zinc-400"
      >
        Remove
      </button>
    </div>
  );
}

function DraftSummary({ draft, roles }: { draft: RuleDraft; roles: BuilderRole[] }) {
  const points = roles
    .filter((role) => !role.isSupervisor)
    .map((role) => `${role.name} ${draft.points[role.id] ?? role.points}`)
    .join(", ");
  const setAsideRole = roles.find((role) => role.id === draft.setAside?.staffRoleId);
  return (
    <ul className="text-sm">
      <li>Rule: {POOLING_RULE_LABELS[draft.type].label}</li>
      <li>Points: {points}</li>
      <li>
        {draft.setAside && setAsideRole
          ? `Set-aside: ${setAsideRole.name} keeps ${draft.setAside.percent}%`
          : "Set-aside: none"}
      </li>
    </ul>
  );
}

function SampleTable({
  preview,
  percent,
}: {
  preview: ReturnType<typeof previewDraft>;
  /** The draft's set-aside percentage, if any. */
  percent: number | null;
}) {
  if (preview.rows.length === 0) {
    return (
      <p className="text-zinc-600 dark:text-zinc-400">
        Add a job role that shares in the pool to see a preview.
      </p>
    );
  }
  return (
    <>
      <table className="w-full border-collapse text-left text-sm">
        <caption className="sr-only">Sample shift preview</caption>
        <thead>
          <tr className="border-b border-zinc-300 dark:border-zinc-700">
            <th scope="col" className="py-2 pr-4">
              Person
            </th>
            <th scope="col" className="py-2 pr-4 text-right">
              Hours
            </th>
            <th scope="col" className="py-2 pr-4 text-right">
              Points
            </th>
            <th scope="col" className="py-2 text-right">
              Share
            </th>
          </tr>
        </thead>
        <tbody>
          {preview.rows.map((row) => (
            <tr key={row.name} className="border-b border-zinc-200 dark:border-zinc-800">
              <th scope="row" className="py-2 pr-4 font-normal">
                {row.name}
              </th>
              <td className="py-2 pr-4 text-right tabular-nums">{row.hours}</td>
              <td className="py-2 pr-4 text-right tabular-nums">{row.points}</td>
              <td className="py-2 text-right tabular-nums">{formatCents(row.cents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {preview.setAsideRoleName && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {preview.setAsideRoleName} keeps {percent}% of the sample tips (
          {formatCents(preview.setAsideCents)}).
        </p>
      )}
    </>
  );
}

interface ApproveDraftProps {
  venueId: string;
  draft: RuleDraft;
  version: string;
  disabled: boolean;
}

/** The only place the builder talks to the server: the owner's explicit Approve. */
function ApproveDraft({ venueId, draft, version, disabled }: ApproveDraftProps): React.JSX.Element {
  const [state, formAction, pending] = useActionState(
    approveRuleDraft.bind(null, venueId),
    initialSettingsFormState,
  );

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="type" value={draft.type} />
      {Object.entries(draft.points).map(([id, points]) => (
        <input key={id} type="hidden" name={`points.${id}`} value={String(points)} />
      ))}
      <input type="hidden" name="setAsideRoleId" value={draft.setAside?.staffRoleId ?? ""} />
      <input
        type="hidden"
        name="setAsidePercent"
        value={draft.setAside ? String(draft.setAside.percent) : ""}
      />
      <input type="hidden" name="version" value={version} />
      {state.status === "saved" && (
        <p role="status" className="text-green-800 dark:text-green-300">
          Rule saved. Shifts previewed from now on use it.
        </p>
      )}
      {state.status === "invalid" && state.formError && (
        <p
          role="alert"
          className="rounded border border-red-600 bg-red-50 p-3 text-red-800 dark:bg-red-950 dark:text-red-200"
        >
          {state.formError}
        </p>
      )}
      <button
        type="submit"
        disabled={disabled || pending}
        className="self-start rounded bg-green-700 px-4 py-2 font-medium text-white disabled:opacity-60"
      >
        {pending ? "Saving…" : "Approve and save rule"}
      </button>
    </form>
  );
}
