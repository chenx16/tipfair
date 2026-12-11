"use client";

import { useActionState } from "react";
import { acceptInvite } from "@/server/invites/accept-invite";
import { initialAcceptInviteState } from "@/server/invites/accept-invite-state";

/** The invitee's "Accept invite" button; the server takes the role from the stored invite. */
export function AcceptInviteForm({ token }: { token: string }): React.JSX.Element {
  const [state, formAction, pending] = useActionState(
    acceptInvite.bind(null, token),
    initialAcceptInviteState,
  );

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <button
        type="submit"
        disabled={pending}
        className="self-start rounded bg-foreground px-4 py-2 font-medium text-background disabled:opacity-60"
      >
        {pending ? "Joining…" : "Accept invite"}
      </button>
      {state.status === "error" && (
        <p role="alert" className="text-red-700 dark:text-red-400">
          {state.message}
        </p>
      )}
    </form>
  );
}
