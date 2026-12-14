import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { InviteForm } from "@/components/InviteForm";
import { MemberRoleForm } from "@/components/MemberRoleForm";
import { ConfirmActionButton } from "@/components/VenueAdmin";
import { requireUser } from "@/server/auth/current-user";
import { removeMember, revokeInvite } from "@/server/venues/manage-members";
import { getVenueMembersPage, type VenueMembersData } from "@/server/venues/venue-members";

export const metadata: Metadata = {
  title: "Members · TipFair",
};

export default function MembersPage({ params }: PageProps<"/venues/[venueId]/members">) {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-10">
      <Link href="/dashboard" className="text-sm text-zinc-600 hover:underline dark:text-zinc-400">
        ← Dashboard
      </Link>
      <Suspense fallback={<p className="text-zinc-500">Loading members…</p>}>
        <Members params={params} />
      </Suspense>
    </main>
  );
}

/** Reads the session and the venue, so it streams in behind the Suspense boundary. */
async function Members({ params }: { params: Promise<{ venueId: string }> }) {
  await requireUser();
  const { venueId } = await params;
  const page = await getVenueMembersPage(venueId);

  if (page.status === "forbidden") {
    return (
      <section className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Not allowed</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          Only this venue&apos;s owner and managers can open its members page.
        </p>
      </section>
    );
  }

  const { data } = page;
  const isOwner = data.viewerRole === "OWNER";
  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{data.venueName} · Members</h1>
        <p className="text-zinc-600 dark:text-zinc-400">You are the {data.viewerRole}.</p>
      </header>
      <MembersTable data={data} isOwner={isOwner} />
      {isOwner && (
        <>
          <section aria-labelledby="invite-heading" className="flex flex-col gap-3">
            <h2 id="invite-heading" className="text-lg font-medium">
              Invite someone
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Demo: no email is sent. Copy the link and send it yourself.
            </p>
            <InviteForm venueId={data.venueId} staffRoles={data.staffRoles} />
          </section>
          <PendingInvites data={data} />
        </>
      )}
    </>
  );
}

function MembersTable({ data, isOwner }: { data: VenueMembersData; isOwner: boolean }) {
  return (
    <table className="w-full text-left text-sm" aria-label="Members">
      <thead className="border-b border-zinc-300 dark:border-zinc-700">
        <tr>
          <th className="py-2">Name</th>
          <th>Email</th>
          <th>Role</th>
          <th>Job role</th>
          {isOwner && <th>Change role</th>}
          {isOwner && <th>Remove</th>}
        </tr>
      </thead>
      <tbody>
        {data.members.map((m) => (
          <tr key={m.membershipId} className="border-b border-zinc-200 dark:border-zinc-800">
            <td className="py-2">{m.name ?? "—"}</td>
            <td>{m.email}</td>
            <td>{m.role}</td>
            <td>{m.staffRole?.name ?? "—"}</td>
            {isOwner && (
              <td>
                {m.role === "OWNER" ? (
                  <span className="text-zinc-500">Owner</span>
                ) : (
                  <MemberRoleForm
                    venueId={data.venueId}
                    membershipId={m.membershipId}
                    memberLabel={m.name ?? m.email}
                    role={m.role}
                    staffRoleId={m.staffRole?.id ?? null}
                    staffRoles={data.staffRoles}
                  />
                )}
              </td>
            )}
            {isOwner && (
              <td>
                {m.role !== "OWNER" && (
                  <ConfirmActionButton
                    action={removeMember.bind(null, data.venueId, m.membershipId)}
                    label="Remove"
                    accessibleName={`Remove ${m.name ?? m.email}`}
                    confirmMessage={`Remove ${m.name ?? m.email} from ${data.venueName}? They lose access; their past shares are kept.`}
                  />
                )}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function PendingInvites({ data }: { data: VenueMembersData }) {
  return (
    <section aria-labelledby="pending-heading" className="flex flex-col gap-2">
      <h2 id="pending-heading" className="text-lg font-medium">
        Pending invites
      </h2>
      {data.pendingInvites.length === 0 ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">No pending invites.</p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm">
          {data.pendingInvites.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {i.email} · {i.role}
                {i.staffRoleName ? ` (${i.staffRoleName})` : ""} · expires{" "}
                {i.expiresAt.toISOString().slice(0, 10)}
              </span>
              <ConfirmActionButton
                action={revokeInvite.bind(null, data.venueId, i.id)}
                label="Revoke"
                accessibleName={`Revoke the invite for ${i.email}`}
                confirmMessage={`Revoke the invite for ${i.email}? The link stops working.`}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
