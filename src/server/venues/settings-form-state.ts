/** State returned by the venue settings actions (pooling rule, staff roles) to `useActionState`. */
export type SettingsFormState =
  | { status: "idle" }
  | { status: "saved" }
  | { status: "invalid"; fieldErrors: Record<string, string>; formError?: string };

export const initialSettingsFormState: SettingsFormState = { status: "idle" };
