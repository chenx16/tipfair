import Link from "next/link";
import { POOLING_RULE_LABELS } from "@/lib/split/pooling-rule";
import type { VenueSettingsData } from "@/server/venues/venue-settings";
import { PoolingRuleForm } from "./PoolingRuleForm";
import { AddStaffRoleForm, StaffRoleForm } from "./StaffRoleForm";

/**
 * The venue's pooling rule and job roles. The OWNER gets forms; a MANAGER gets a read-only
 * view. The server actions check the OWNER role again: hiding the forms is not access control.
 */
export function PoolingSettings({ data }: { data: VenueSettingsData }): React.JSX.Element {
  return (
    <>
      <section aria-labelledby="rule-heading" className="flex flex-col gap-3">
        <h2 id="rule-heading" className="text-lg font-medium">
          Pooling rule
        </h2>
        {data.canEdit ? (
          <PoolingRuleForm
            venueId={data.venueId}
            ruleType={data.ruleType}
            labelledBy="rule-heading"
          />
        ) : (
          <p>
            <span className="font-medium">{POOLING_RULE_LABELS[data.ruleType].label}</span>
            {" · "}
            <span className="text-zinc-600 dark:text-zinc-400">
              {POOLING_RULE_LABELS[data.ruleType].description}
            </span>
          </p>
        )}
        <p className="text-sm">
          {data.setAside
            ? `${data.setAside.staffRoleName} keeps ${data.setAside.percent}% of each shift's tips.`
            : "No set-aside: the whole pool is split by the rule."}
        </p>
        {data.canEdit && (
          <p className="text-sm">
            <Link
              href={`/venues/${data.venueId}/settings/builder`}
              aria-label="Open the rule builder"
              className="underline"
            >
              Rule builder
            </Link>{" "}
            <span className="text-zinc-600 dark:text-zinc-400">
              — pick a template or build the rule from plain sentences, with a live preview.
            </span>
          </p>
        )}
      </section>
      <section aria-labelledby="roles-heading" className="flex flex-col gap-3">
        <h2 id="roles-heading" className="text-lg font-medium">
          Staff roles
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Points weight each job role, e.g. Server 1.0 and Busser 0.5. Changes apply to shifts
          entered from now on.
        </p>
        {data.canEdit ? <EditableRoles data={data} /> : <RolesTable data={data} />}
      </section>
      {!data.canEdit && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Only the owner can change the pooling rule and staff roles.
        </p>
      )}
    </>
  );
}

function EditableRoles({ data }: { data: VenueSettingsData }): React.JSX.Element {
  return (
    <>
      <ul aria-label="Staff roles" className="flex flex-col gap-2">
        {data.staffRoles.map((role) => (
          <li key={role.id}>
            <StaffRoleForm venueId={data.venueId} role={role} />
          </li>
        ))}
      </ul>
      <AddStaffRoleForm venueId={data.venueId} />
    </>
  );
}

function RolesTable({ data }: { data: VenueSettingsData }): React.JSX.Element {
  return (
    <table className="w-full text-left text-sm" aria-label="Staff roles">
      <thead className="border-b border-zinc-300 dark:border-zinc-700">
        <tr>
          <th className="py-2">Job role</th>
          <th>Points</th>
          <th>Supervisor</th>
        </tr>
      </thead>
      <tbody>
        {data.staffRoles.map((role) => (
          <tr key={role.id} className="border-b border-zinc-200 dark:border-zinc-800">
            <td className="py-2">{role.name}</td>
            <td>{role.points}</td>
            <td>{role.isSupervisor ? "Supervisor (no tip share)" : ""}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
