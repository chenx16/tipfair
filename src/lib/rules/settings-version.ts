import type { PoolingRuleType } from "@/lib/split/pooling-rule";

/** The saved settings a rule-builder draft starts from. */
export interface SavedSettings {
  type: PoolingRuleType;
  setAside: { staffRoleId: string; percent: number } | null;
  roles: { id: string; points: number }[];
}

/**
 * A version string of the saved rule settings (#32 security review Low 4): the builder sends
 * back the version it started from, and approve refuses if the settings changed since, so a
 * draft never silently undoes another change.
 */
export function settingsVersion(settings: SavedSettings): string {
  const aside = settings.setAside
    ? `${settings.setAside.staffRoleId}:${settings.setAside.percent}`
    : "none";
  const roles = [...settings.roles]
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((role) => `${role.id}:${role.points}`)
    .join(",");
  return `${settings.type}|${aside}|${roles}`;
}
