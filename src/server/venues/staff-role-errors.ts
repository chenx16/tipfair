import type { SettingsFormState } from "./settings-form-state";

/** Prisma's unique-constraint error (here: StaffRole @@unique([venueId, name])). */
export function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

/** The state to return when saving a staff role failed. Never shows raw database errors. */
export function staffRoleSaveError(error: unknown, action: string): SettingsFormState {
  if (isUniqueViolation(error)) {
    return {
      status: "invalid",
      fieldErrors: { name: "This venue already has a role with that name" },
    };
  }
  console.error(`${action} failed`, error);
  return {
    status: "invalid",
    fieldErrors: {},
    formError: "Could not save the role. Please try again.",
  };
}

/** Reads the add/edit staff role form fields. */
export function staffRoleFormFields(formData: FormData): {
  name: unknown;
  points: unknown;
  isSupervisor: unknown;
} {
  return {
    name: formData.get("name"),
    points: formData.get("points"),
    isSupervisor: formData.get("isSupervisor"),
  };
}
