import { describe, expect, it } from "vitest";
import {
  applyBlocks,
  applyTemplate,
  blockSentence,
  previewDraft,
  sampleShift,
  SAMPLE_TOTAL_CENTS,
  TEMPLATES,
  templateUnavailableReason,
  type BuilderRole,
  type RuleDraft,
} from "./rule-builder";

const SERVER: BuilderRole = { id: "sr-server", name: "Server", points: 1, isSupervisor: false };
const BUSSER: BuilderRole = { id: "sr-busser", name: "Busser", points: 0.25, isSupervisor: false };
const BAR: BuilderRole = { id: "sr-bar", name: "Bar", points: 0.8, isSupervisor: false };
const LEAD: BuilderRole = { id: "sr-lead", name: "Shift lead", points: 1, isSupervisor: true };
const ROLES = [SERVER, BUSSER, BAR, LEAD];

const CURRENT_POINTS = { "sr-server": 1, "sr-busser": 0.25, "sr-bar": 0.8, "sr-lead": 1 };

function draft(overrides: Partial<RuleDraft> = {}): RuleDraft {
  return { type: "HOURS_X_POINTS", points: { ...CURRENT_POINTS }, setAside: null, ...overrides };
}

describe("templates (#32 AC1)", () => {
  it("offers at least 3 templates", () => {
    expect(TEMPLATES.map((t) => t.label)).toEqual([
      "Split by hours",
      "Servers 1.0 / Bussers 0.5",
      "Hours × role points",
      "Role points only",
    ]);
  });

  it.each([
    ["hours", draft({ type: "HOURS" })],
    ["hours-x-points", draft()],
    ["points", draft({ type: "POINTS" })],
  ] as const)("%s keeps the current points and clears the set-aside", (id, expected) => {
    expect(applyTemplate(id, ROLES)).toEqual(expected);
  });

  it("Servers 1.0 / Bussers 0.5 sets those two roles and hours × role points", () => {
    expect(applyTemplate("servers-bussers", ROLES)).toEqual(
      draft({ points: { ...CURRENT_POINTS, "sr-server": 1, "sr-busser": 0.5 } }),
    );
  });

  it("matches role names case-insensitively, singular or plural", () => {
    const roles = [
      { ...SERVER, name: "servers" },
      { ...BUSSER, name: "BUSSER" },
    ];
    expect(templateUnavailableReason("servers-bussers", roles)).toBeNull();
    expect(applyTemplate("servers-bussers", roles).points).toEqual({
      "sr-server": 1,
      "sr-busser": 0.5,
    });
  });

  it("explains why Servers 1.0 / Bussers 0.5 is unavailable without those roles", () => {
    expect(templateUnavailableReason("servers-bussers", [SERVER, BAR])).toBe(
      "Needs job roles named Server and Busser.",
    );
    expect(templateUnavailableReason("hours", [SERVER])).toBeNull();
  });
});

describe("role ratio block (#32 AC2, AC5)", () => {
  it("gives role A k× role B's points; role B keeps its points", () => {
    const { draft: result, errors } = applyBlocks(
      draft(),
      [{ kind: "ratio", roleA: "sr-server", roleB: "sr-busser", times: "2" }],
      ROLES,
    );

    expect(errors).toEqual({});
    expect(result.points).toEqual({ ...CURRENT_POINTS, "sr-server": 0.5, "sr-busser": 0.25 });
  });

  it("switches hours only to hours × role points so the ratio counts", () => {
    const { draft: result } = applyBlocks(
      draft({ type: "HOURS" }),
      [{ kind: "ratio", roleA: "sr-server", roleB: "sr-bar", times: "1.25" }],
      ROLES,
    );

    expect(result.type).toBe("HOURS_X_POINTS");
    expect(result.points["sr-server"]).toBe(1);
  });

  it("keeps role points only (the ratio still counts there)", () => {
    const { draft: result } = applyBlocks(
      draft({ type: "POINTS" }),
      [{ kind: "ratio", roleA: "sr-server", roleB: "sr-busser", times: "3" }],
      ROLES,
    );

    expect(result.type).toBe("POINTS");
    expect(result.points["sr-server"]).toBe(0.75);
  });

  it.each([
    [
      "the same role twice",
      { roleA: "sr-server", roleB: "sr-server", times: "2" },
      "Pick two different roles.",
    ],
    ["an unknown role", { roleA: "sr-x", roleB: "sr-busser", times: "2" }, "Pick a job role."],
    [
      "a supervisor role",
      { roleA: "sr-lead", roleB: "sr-busser", times: "2" },
      "Shift lead is a supervisor role and gets no share.",
    ],
    [
      "a ratio that is not a number",
      { roleA: "sr-server", roleB: "sr-busser", times: "two" },
      "Enter how many times, e.g. 2 or 1.5.",
    ],
    [
      "a ratio below 0.1",
      { roleA: "sr-server", roleB: "sr-busser", times: "0.05" },
      "Enter a number from 0.1 to 10.",
    ],
    [
      "a ratio above 10",
      { roleA: "sr-server", roleB: "sr-busser", times: "11" },
      "Enter a number from 0.1 to 10.",
    ],
    [
      "points with more than 2 decimals",
      { roleA: "sr-server", roleB: "sr-busser", times: "1.5" },
      "Server would get 0.375 points; points can have at most 2 decimals.",
    ],
    [
      "points above 99.99",
      { roleA: "sr-server", roleB: "sr-server2", times: "10" },
      "Server would get 100 points; points must be 0.01 to 99.99.",
    ],
  ])("rejects %s and leaves the draft unchanged", (_name, fields, message) => {
    const roles = [
      ...ROLES,
      { id: "sr-server2", name: "Head server", points: 10, isSupervisor: false },
    ];
    const base = draft({ points: { ...CURRENT_POINTS, "sr-server2": 10 } });

    const { draft: result, errors } = applyBlocks(base, [{ kind: "ratio", ...fields }], roles);

    expect(errors).toEqual({ 0: message });
    expect(result).toEqual(base);
  });
});

describe("set-aside block (#32 AC2, AC5)", () => {
  it("sets the role and percentage", () => {
    const { draft: result, errors } = applyBlocks(
      draft(),
      [{ kind: "setAside", roleId: "sr-bar", percent: "10" }],
      ROLES,
    );

    expect(errors).toEqual({});
    expect(result.setAside).toEqual({ staffRoleId: "sr-bar", percent: 10 });
  });

  it.each([
    ["a percentage that is not a whole number", "12.5", "Enter a whole percentage from 1 to 50."],
    ["0%", "0", "Enter a whole percentage from 1 to 50."],
    ["more than 50%", "51", "Enter a whole percentage from 1 to 50."],
  ])("rejects %s", (_name, percent, message) => {
    const { errors, draft: result } = applyBlocks(
      draft(),
      [{ kind: "setAside", roleId: "sr-bar", percent }],
      ROLES,
    );

    expect(errors).toEqual({ 0: message });
    expect(result.setAside).toBeNull();
  });

  it("rejects a supervisor role", () => {
    const { errors } = applyBlocks(
      draft(),
      [{ kind: "setAside", roleId: "sr-lead", percent: "10" }],
      ROLES,
    );

    expect(errors).toEqual({ 0: "Shift lead is a supervisor role and gets no share." });
  });

  it("allows only one set-aside", () => {
    const { errors, draft: result } = applyBlocks(
      draft(),
      [
        { kind: "setAside", roleId: "sr-bar", percent: "10" },
        { kind: "setAside", roleId: "sr-busser", percent: "5" },
      ],
      ROLES,
    );

    expect(errors).toEqual({ 1: "Only one role can keep a set-aside." });
    expect(result.setAside).toEqual({ staffRoleId: "sr-bar", percent: 10 });
  });
});

describe("blocks together (#32 AC5)", () => {
  const BLOCKS = [
    { kind: "ratio", roleA: "sr-server", roleB: "sr-busser", times: "4" },
    { kind: "setAside", roleId: "sr-bar", percent: "10" },
  ] as const;

  it("apply in order, and the same blocks always give the same draft", () => {
    const first = applyBlocks(draft({ type: "HOURS" }), [...BLOCKS], ROLES);
    const second = applyBlocks(draft({ type: "HOURS" }), [...BLOCKS], ROLES);

    expect(first).toEqual(second);
    expect(first.draft).toEqual({
      type: "HOURS_X_POINTS",
      points: { ...CURRENT_POINTS, "sr-server": 1 },
      setAside: { staffRoleId: "sr-bar", percent: 10 },
    });
  });

  it("do not change the base draft", () => {
    const base = draft();
    applyBlocks(base, [...BLOCKS], ROLES);

    expect(base).toEqual(draft());
  });

  it("read as plain sentences", () => {
    expect(BLOCKS.map((block) => blockSentence(block, ROLES))).toEqual([
      "Server gets 4× what Busser gets",
      "Bar keeps 10% of the tips",
    ]);
  });
});

describe("sample shift and preview (#32 AC3)", () => {
  it("has two people (6h and 4h) per role that may share, and no supervisors", () => {
    expect(sampleShift([SERVER, LEAD])).toEqual([
      { id: "sr-server-1", name: "Server 1", roleId: "sr-server", hours: 6 },
      { id: "sr-server-2", name: "Server 2", roleId: "sr-server", hours: 4 },
    ]);
  });

  it("splits $400.00 with the draft's rule and points", () => {
    const preview = previewDraft(draft({ points: { "sr-server": 1, "sr-busser": 0.5 } }), [
      SERVER,
      BUSSER,
    ]);

    expect(preview).toEqual({
      rows: [
        { name: "Server 1", roleName: "Server", hours: 6, points: 1, cents: 16000 },
        { name: "Server 2", roleName: "Server", hours: 4, points: 1, cents: 10667 },
        { name: "Busser 1", roleName: "Busser", hours: 6, points: 0.5, cents: 8000 },
        { name: "Busser 2", roleName: "Busser", hours: 4, points: 0.5, cents: 5333 },
      ],
      setAsideCents: 0,
      setAsideRoleName: null,
    });
    expect(preview.rows.reduce((acc, row) => acc + row.cents, 0)).toBe(SAMPLE_TOTAL_CENTS);
  });

  it("shows the set-aside in the preview", () => {
    const preview = previewDraft(
      draft({
        points: { "sr-server": 1, "sr-bar": 1 },
        setAside: { staffRoleId: "sr-bar", percent: 10 },
      }),
      [SERVER, BAR],
    );

    expect(preview.setAsideCents).toBe(4000);
    expect(preview.setAsideRoleName).toBe("Bar");
    expect(preview.rows.map((row) => row.cents)).toEqual([21600, 14400, 2400, 1600]);
  });

  it("changes when a block changes (live preview)", () => {
    const base = draft({ points: { "sr-server": 1, "sr-busser": 0.5 } });
    const before = previewDraft(base, [SERVER, BUSSER]);
    const { draft: after } = applyBlocks(
      base,
      [{ kind: "ratio", roleA: "sr-server", roleB: "sr-busser", times: "4" }],
      [SERVER, BUSSER],
    );

    expect(previewDraft(after, [SERVER, BUSSER]).rows[0].cents).toBeGreaterThan(
      before.rows[0].cents,
    );
  });
});
