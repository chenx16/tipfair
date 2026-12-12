"use client";

import { useActionState } from "react";
import { addStaffRole } from "@/server/venues/add-staff-role";
import {
  initialSettingsFormState,
  type SettingsFormState,
} from "@/server/venues/settings-form-state";
import { updateStaffRole } from "@/server/venues/update-staff-role";
import { inputClass } from "./form-fields";

interface StaffRoleFieldsProps {
  /** Unique per form, so error ids do not clash between rows. */
  idPrefix: string;
  nameLabel: string;
  pointsLabel: string;
  /** Accessible name of the supervisor checkbox, e.g. "Busser is a supervisor (no tip share)". */
  supervisorLabel: string;
  name?: string;
  points?: string;
  isSupervisor?: boolean;
  errors: Record<string, string>;
}

/** Name and points inputs shared by the add and edit forms. */
function StaffRoleFields(props: StaffRoleFieldsProps): React.JSX.Element {
  const { idPrefix, nameLabel, pointsLabel, supervisorLabel, name, points, isSupervisor, errors } =
    props;
  const errorId = (field: string): string => `${idPrefix}-${field}-error`;
  const aria = (field: string) =>
    field in errors ? { "aria-invalid": true, "aria-describedby": errorId(field) } : {};

  return (
    <>
      <input
        name="name"
        aria-label={nameLabel}
        defaultValue={name}
        maxLength={40}
        className={`${inputClass} w-40`}
        {...aria("name")}
      />
      <input
        name="points"
        aria-label={pointsLabel}
        defaultValue={points}
        inputMode="decimal"
        className={`${inputClass} w-20`}
        {...aria("points")}
      />
      <label className="flex items-center gap-1 text-sm">
        <input
          type="checkbox"
          name="isSupervisor"
          aria-label={supervisorLabel}
          defaultChecked={isSupervisor}
          {...aria("isSupervisor")}
        />
        Supervisor (no tip share)
      </label>
      {["name", "points", "isSupervisor"].map(
        (field) =>
          errors[field] && (
            <p
              key={field}
              id={errorId(field)}
              className="w-full text-sm text-red-700 dark:text-red-400"
            >
              {errors[field]}
            </p>
          ),
      )}
    </>
  );
}

function FormStatus({ state, savedText }: { state: SettingsFormState; savedText: string }) {
  if (state.status === "saved")
    return <span className="text-sm text-emerald-700">{savedText}</span>;
  if (state.status === "invalid" && state.formError) {
    return (
      <span role="alert" className="text-sm text-red-700 dark:text-red-400">
        {state.formError}
      </span>
    );
  }
  return null;
}

const buttonClass = "rounded border border-zinc-300 px-2 py-1 text-sm dark:border-zinc-700";

export interface StaffRoleFormProps {
  venueId: string;
  role: { id: string; name: string; points: string; isSupervisor: boolean };
}

/** Owner control: rename a job role, change its points or mark it as supervisor. */
export function StaffRoleForm({ venueId, role }: StaffRoleFormProps): React.JSX.Element {
  const [state, formAction, pending] = useActionState(
    updateStaffRole.bind(null, venueId, role.id),
    initialSettingsFormState,
  );
  const errors = state.status === "invalid" ? state.fieldErrors : {};

  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <StaffRoleFields
        idPrefix={`role-${role.id}`}
        nameLabel={`Name of ${role.name}`}
        pointsLabel={`Points for ${role.name}`}
        supervisorLabel={`${role.name} is a supervisor (no tip share)`}
        name={role.name}
        points={role.points}
        isSupervisor={role.isSupervisor}
        errors={errors}
      />
      <button
        type="submit"
        disabled={pending}
        aria-label={`Save ${role.name}`}
        className={buttonClass}
      >
        Save
      </button>
      <FormStatus state={state} savedText="Saved" />
    </form>
  );
}

/** Owner control: add a job role with points. */
export function AddStaffRoleForm({ venueId }: { venueId: string }): React.JSX.Element {
  const [state, formAction, pending] = useActionState(
    addStaffRole.bind(null, venueId),
    initialSettingsFormState,
  );
  const errors = state.status === "invalid" ? state.fieldErrors : {};

  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <StaffRoleFields
        idPrefix="new-role"
        nameLabel="New role name"
        pointsLabel="New role points"
        supervisorLabel="New role is a supervisor (no tip share)"
        errors={errors}
      />
      <button type="submit" disabled={pending} className={buttonClass}>
        Add role
      </button>
      <FormStatus state={state} savedText="Role added" />
    </form>
  );
}
