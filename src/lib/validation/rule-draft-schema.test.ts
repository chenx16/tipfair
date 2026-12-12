import { describe, expect, it } from "vitest";
import { parseRuleDraftForm } from "./rule-draft-schema";

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

const VALID = {
  type: "HOURS_X_POINTS",
  "points.sr-server": "1",
  "points.sr-busser": "0.5",
  setAsideRoleId: "sr-bar",
  setAsidePercent: "10",
};

describe("parseRuleDraftForm (#32 AC4)", () => {
  it("reads the rule type, the points per job role and the set-aside", () => {
    expect(parseRuleDraftForm(form(VALID))).toEqual({
      success: true,
      data: {
        type: "HOURS_X_POINTS",
        points: { "sr-server": 1, "sr-busser": 0.5 },
        setAside: { staffRoleId: "sr-bar", percent: 10 },
      },
    });
  });

  it("reads no set-aside when both fields are empty", () => {
    const result = parseRuleDraftForm(form({ ...VALID, setAsideRoleId: "", setAsidePercent: "" }));

    expect(result.success && result.data.setAside).toBeNull();
  });

  it.each([
    ["an unknown rule type", { type: "ALL_TO_ME" }],
    ["points out of range", { "points.sr-server": "100" }],
    ["points with 3 decimals", { "points.sr-server": "1.005" }],
    ["a bad job-role id", { "points.../x": "1" }],
    ["a set-aside of 60%", { setAsidePercent: "60" }],
    ["a set-aside percent with decimals", { setAsidePercent: "10.5" }],
    ["a set-aside without a percent", { setAsidePercent: "" }],
    ["a percent without a set-aside role", { setAsideRoleId: "" }],
  ])("rejects %s", (_name, change) => {
    expect(parseRuleDraftForm(form({ ...VALID, ...change }))).toMatchObject({ success: false });
  });

  it("rejects a draft with no job-role points", () => {
    expect(
      parseRuleDraftForm(form({ type: "HOURS", setAsideRoleId: "", setAsidePercent: "" })),
    ).toMatchObject({
      success: false,
    });
  });
});
