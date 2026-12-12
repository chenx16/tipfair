"use client";

import { useActionState, useState } from "react";
import { changeMemberRole } from "@/server/venues/change-member-role";
import { initialChangeMemberRoleState } from "@/server/venues/change-member-role-state";
import { FieldError, inputClass } from "./form-fields";

export interface MemberRoleFormProps {
  venueId: string;
  membershipId: string;
  memberLabel: string;
  role: "MANAGER" | "STAFF";
  staffRoleId: string | null;
  staffRoles: Array<{ id: string; name: string }>;
}

/** Owner control in the members table: switch a member between MANAGER and STAFF. */
export function MemberRoleForm(props: MemberRoleFormProps): React.JSX.Element {
  const { venueId, membershipId, memberLabel, role, staffRoleId, staffRoles } = props;
  const [state, formAction, pending] = useActionState(
    changeMemberRole.bind(null, venueId, membershipId),
    initialChangeMemberRoleState,
  );
  const errors = state.status === "invalid" ? state.fieldErrors : {};
  // The job-role select is for STAFF only: managers can't be in the tip pool (#27).
  const [chosenRole, setChosenRole] = useState(role);

  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <select
        name="role"
        aria-label={`Role for ${memberLabel}`}
        value={chosenRole}
        onChange={(event) => setChosenRole(event.target.value as "MANAGER" | "STAFF")}
        className={`${inputClass} w-auto`}
      >
        <option value="STAFF">STAFF</option>
        <option value="MANAGER">MANAGER</option>
      </select>
      {chosenRole === "STAFF" && (
        <select
          name="staffRoleId"
          aria-label={`Job role for ${memberLabel}`}
          defaultValue={staffRoleId ?? staffRoles[0]?.id ?? ""}
          className={`${inputClass} w-auto`}
        >
          {staffRoles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      )}
      <button
        type="submit"
        disabled={pending}
        aria-label={`Save role for ${memberLabel}`}
        className="rounded border border-zinc-300 px-2 py-1 text-sm dark:border-zinc-700"
      >
        Save
      </button>
      {state.status === "saved" && <span className="text-sm text-emerald-700">Saved</span>}
      <FieldError name="role" errors={errors} />
      <FieldError name="staffRoleId" errors={errors} />
      {state.status === "invalid" && state.formError && (
        <span role="alert" className="text-sm text-red-700 dark:text-red-400">
          {state.formError}
        </span>
      )}
    </form>
  );
}
