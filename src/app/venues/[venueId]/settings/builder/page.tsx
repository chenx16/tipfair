import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RuleBuilder } from "@/components/RuleBuilder";
import type { BuilderRole, RuleDraft } from "@/lib/rules/rule-builder";
import { settingsVersion } from "@/lib/rules/settings-version";
import { requireUser } from "@/server/auth/current-user";
import { getVenueSettingsPage } from "@/server/venues/venue-settings";

export const metadata: Metadata = {
  title: "Rule builder · TipFair",
  description:
    "Build the venue's pooling rule from a template and plain sentences, with a preview.",
};

export default function RuleBuilderPage({
  params,
}: PageProps<"/venues/[venueId]/settings/builder">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-10">
      <Suspense fallback={<p className="text-zinc-500">Loading the rule builder…</p>}>
        <Builder params={params} />
      </Suspense>
    </main>
  );
}

/** Reads the session and the venue, so it streams in behind the Suspense boundary. */
async function Builder({ params }: { params: Promise<{ venueId: string }> }) {
  await requireUser();
  const { venueId } = await params;
  const page = await getVenueSettingsPage(venueId);
  // Owner only: anyone else gets a 404 that does not reveal the venue. approveRuleDraft checks
  // the OWNER role again on the server.
  if (page.status !== "ok" || !page.data.canEdit) notFound();
  const { data } = page;

  const roles: BuilderRole[] = data.staffRoles.map((role) => ({
    id: role.id,
    name: role.name,
    points: Number(role.points),
    isSupervisor: role.isSupervisor,
  }));
  const current: RuleDraft = {
    type: data.ruleType,
    points: Object.fromEntries(roles.map((role) => [role.id, role.points])),
    setAside: data.setAside
      ? { staffRoleId: data.setAside.staffRoleId, percent: data.setAside.percent }
      : null,
  };

  return (
    <>
      <header className="flex flex-col gap-1">
        <Link
          href={`/venues/${data.venueId}/settings`}
          className="text-sm text-zinc-600 underline dark:text-zinc-400"
        >
          ← Pooling settings
        </Link>
        <h1 className="text-2xl font-semibold">{data.venueName} · Rule builder</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          Pick a template, add plain sentences, and check the preview on a sample shift. Nothing is
          saved until you approve. Managers, owners and supervisors never get a share.
        </p>
      </header>
      <RuleBuilder
        venueId={data.venueId}
        roles={roles}
        current={current}
        version={settingsVersion({
          type: current.type,
          setAside: current.setAside,
          roles: roles.map((role) => ({ id: role.id, points: role.points })),
        })}
      />
    </>
  );
}
