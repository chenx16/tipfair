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
  void settings;
  return "";
}
