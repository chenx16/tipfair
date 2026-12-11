import type { Metadata } from "next";
import { Suspense } from "react";
import { AcceptInviteForm } from "@/components/AcceptInviteForm";
import { signInToAcceptInvite } from "@/server/auth/actions";
import { hasSessionCookie } from "@/server/auth/current-user";
import { getInviteDetails } from "@/server/invites/invite-details";
import { INVITE_PROBLEM_MESSAGES } from "@/server/invites/invite-rules";

export const metadata: Metadata = {
  title: "Invite · TipFair",
};

export default function InvitePage({ params }: PageProps<"/invites/[token]">) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-16">
      <Suspense fallback={<p className="text-zinc-500">Loading invite…</p>}>
        <Invite params={params} />
      </Suspense>
    </main>
  );
}

/** Reads the session, so it streams in behind the Suspense boundary (Cache Components). */
async function Invite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  if (!(await hasSessionCookie())) {
    return (
      <>
        <h1 className="text-2xl font-semibold">You&apos;re invited to TipFair</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          Sign in with the Google account the invite was sent to, then accept it.
        </p>
        <form action={signInToAcceptInvite.bind(null, token)}>
          <button
            type="submit"
            className="rounded-full bg-foreground px-5 py-2 font-medium text-background"
          >
            Sign in with Google to accept
          </button>
        </form>
      </>
    );
  }

  const details = await getInviteDetails(token);
  if (details.status === "problem") {
    return (
      <>
        <h1 className="text-2xl font-semibold">Invite unavailable</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          {INVITE_PROBLEM_MESSAGES[details.problem]}
        </p>
      </>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-semibold">Join {details.venueName}</h1>
      <p className="text-zinc-600 dark:text-zinc-400">
        You are invited as {details.role} ({details.email}).
      </p>
      <AcceptInviteForm token={token} />
    </>
  );
}
