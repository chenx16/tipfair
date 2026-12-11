/** State returned by the `changeMemberRole` server action to `useActionState`. */
export type ChangeMemberRoleState =
  | { status: "idle" }
  | { status: "saved" }
  | { status: "invalid"; fieldErrors: Record<string, string>; formError?: string };

export const initialChangeMemberRoleState: ChangeMemberRoleState = { status: "idle" };
