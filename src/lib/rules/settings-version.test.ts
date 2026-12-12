import { describe, expect, it } from "vitest";
import { settingsVersion, type SavedSettings } from "./settings-version";

const SETTINGS: SavedSettings = {
  type: "HOURS_X_POINTS",
  setAside: { staffRoleId: "sr-bar", percent: 10 },
  roles: [
    { id: "sr-server", points: 1 },
    { id: "sr-bar", points: 0.75 },
  ],
};

describe("settingsVersion (#32 security review Low 4)", () => {
  it("is the same for the same settings, whatever the role order", () => {
    expect(settingsVersion(SETTINGS)).toBe(
      settingsVersion({ ...SETTINGS, roles: [...SETTINGS.roles].reverse() }),
    );
  });

  it.each([
    ["the rule type", { type: "HOURS" as const }],
    ["the set-aside percent", { setAside: { staffRoleId: "sr-bar", percent: 11 } }],
    ["the set-aside role", { setAside: { staffRoleId: "sr-server", percent: 10 } }],
    ["no set-aside", { setAside: null }],
    ["a role's points", { roles: [{ id: "sr-server", points: 1.5 }, SETTINGS.roles[1]] }],
    ["a new role", { roles: [...SETTINGS.roles, { id: "sr-host", points: 0.5 }] }],
  ])("changes when %s changes", (_name, change) => {
    expect(settingsVersion({ ...SETTINGS, ...change })).not.toBe(settingsVersion(SETTINGS));
  });
});
