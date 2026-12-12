"use client";

import { useActionState, useState } from "react";
import { createInvite } from "@/server/invites/create-invite";
import { initialCreateInviteState } from "@/server/invites/create-invite-state";
import { FieldError, errorProps, inputClass } from "./form-fields";

export interface InviteFormProps {
  venueId: string;
  staffRoles: Array<{ id: string; name: string }>;
}

const ROLES = ["STAFF", "MANAGER"] as const;

/** Owner form: invite someone by email as MANAGER or STAFF; shows the invite link once. */
export function InviteForm({ venueId, staffRoles }: InviteFormProps): React.JSX.Element {
  const [state, formAction, pending] = useActionState(
    createInvite.bind(null, venueId),
    initialCreateInviteState,
  );
  const values = state.status === "invalid" ? state.values : undefined;
  const errors = state.status === "invalid" ? state.fieldErrors : {};
  // The job-role select is for STAFF only: managers can't be in the tip pool (#27).
  const [chosenRole, setChosenRole] = useState<string | null>(null);
  const role = chosenRole ?? values?.role ?? "STAFF";

  return (
    <div className="flex flex-col gap-4">
      <form action={formAction} noValidate className="grid gap-3 sm:grid-cols-3 sm:items-start">
        <div className="flex flex-col gap-1">
          <label htmlFor="invite-email" className="text-sm font-medium">
            Email
          </label>
          <input
            id="invite-email"
            name="email"
            type="email"
            autoComplete="off"
            defaultValue={values?.email ?? ""}
            className={inputClass}
            {...errorProps("email", errors)}
          />
          <FieldError name="email" errors={errors} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="invite-role" className="text-sm font-medium">
            Role
          </label>
          <select
            id="invite-role"
            name="role"
            value={role}
            onChange={(event) => setChosenRole(event.target.value)}
            className={inputClass}
            {...errorProps("role", errors)}
          >
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
          <FieldError name="role" errors={errors} />
        </div>
        <div className="flex flex-col gap-1">
          {role === "MANAGER" ? (
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Managers get no job role and no share of the tip pool.
            </p>
          ) : (
            <>
              <label htmlFor="invite-staff-role" className="text-sm font-medium">
                Job role (staff only)
              </label>
              <select
                id="invite-staff-role"
                name="staffRoleId"
                defaultValue={values?.staffRoleId ?? staffRoles[0]?.id ?? ""}
                className={inputClass}
                {...errorProps("staffRoleId", errors)}
              >
                {staffRoles.map((staffRole) => (
                  <option key={staffRole.id} value={staffRole.id}>
                    {staffRole.name}
                  </option>
                ))}
              </select>
            </>
          )}
          <FieldError name="staffRoleId" errors={errors} />
        </div>
        <button
          type="submit"
          disabled={pending}
          className="self-start rounded bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-60"
        >
          {pending ? "Creating…" : "Create invite link"}
        </button>
      </form>

      {state.status === "invalid" && state.formError && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {state.formError}
        </p>
      )}

      {state.status === "created" && <CreatedInvite {...state} />}
    </div>
  );
}

interface CreatedInviteProps {
  email: string;
  role: string;
  link: string;
}

function CreatedInvite({ email, role, link }: CreatedInviteProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1 rounded border border-emerald-600 p-3" role="status">
      <label htmlFor="invite-link" className="text-sm">
        Send this link to {email} ({role}). It works once, for that email only, and expires in 7
        days. It will not be shown again.
      </label>
      <input
        id="invite-link"
        aria-label="Invite link"
        readOnly
        value={`${window.location.origin}${link}`}
        className={inputClass}
        onFocus={(event) => event.currentTarget.select()}
      />
    </div>
  );
}
