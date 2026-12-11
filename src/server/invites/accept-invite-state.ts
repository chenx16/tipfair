/** State returned by the `acceptInvite` server action to `useActionState`. */
export type AcceptInviteState = { status: "idle" } | { status: "error"; message: string };

export const initialAcceptInviteState: AcceptInviteState = { status: "idle" };
