// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guard test for `.claude/settings.json` (#59 AC5): CLAUDE.md says "ask before adding any
 * dependency", and the permission system backs that up by asking before npm installs a package.
 * These rules also prompt on bare `npm install` / `npm i` (a trailing ` *` matches the bare command
 * too); `npm ci`, which the skills and CI use, is not matched and runs without a prompt.
 */
type Settings = { permissions: { ask?: string[]; allow?: string[] } };

const settings = JSON.parse(
  readFileSync(join(process.cwd(), ".claude/settings.json"), "utf8"),
) as Settings;

describe(".claude/settings.json (AC5: ask before adding a dependency)", () => {
  it.each(["Bash(npm install *)", "Bash(npm i *)", "Bash(npm add *)"])("asks for %s", (rule) => {
    expect(settings.permissions.ask ?? []).toContain(rule);
  });

  it("does not allow npm install without asking", () => {
    expect(
      (settings.permissions.allow ?? []).filter((rule) => /npm (install|i|add)\b/.test(rule)),
    ).toEqual([]);
  });
});
