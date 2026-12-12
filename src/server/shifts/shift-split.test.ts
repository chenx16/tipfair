import { describe, expect, it } from "vitest";
import type { RosterMember } from "./shift-roster";
import {
  computeShiftSplit,
  NotOnRosterError,
  previewFingerprint,
  splitErrorMessage,
  TipPoolExcludedError,
  splitShift,
} from "./shift-split";
import { TIP_POOL_EXCLUSION_MESSAGE } from "@/lib/split/tip-pool-rule";

const ROSTER: RosterMember[] = [
  {
    membershipId: "m-sam",
    role: "STAFF",
    name: "Sam Server",
    staffRoleId: "sr-server",
    staffRoleName: "Server",
    points: 1,
    supervisor: false,
  },
  {
    membershipId: "m-sky",
    role: "STAFF",
    name: "Sky Server",
    staffRoleId: "sr-server",
    staffRoleName: "Server",
    points: 1,
    supervisor: false,
  },
  {
    membershipId: "m-ben",
    role: "STAFF",
    name: "Ben Busser",
    staffRoleId: "sr-busser",
    staffRoleName: "Busser",
    points: 0.5,
    supervisor: false,
  },
];

describe("computeShiftSplit (#24 AC2)", () => {
  it("weights by hours × role points from the roster: Server 1.0 gets 2× Busser 0.5", () => {
    const rows = computeShiftSplit(
      ROSTER,
      {
        totalCents: 9000,
        entries: [
          { membershipId: "m-sam", hours: 5 },
          { membershipId: "m-ben", hours: 5 },
        ],
      },
      "HOURS_X_POINTS",
    );

    expect(rows).toEqual([
      {
        membershipId: "m-sam",
        name: "Sam Server",
        role: "STAFF",
        hours: 5,
        points: 1,
        cents: 6000,
        leftoverCents: 0,
      },
      {
        membershipId: "m-ben",
        name: "Ben Busser",
        role: "STAFF",
        hours: 5,
        points: 0.5,
        cents: 3000,
        leftoverCents: 0,
      },
    ]);
  });

  it("splits $100 across Sam 6h and Ben 4h as $75.00 / $25.00", () => {
    const rows = computeShiftSplit(
      ROSTER,
      {
        totalCents: 10000,
        entries: [
          { membershipId: "m-sam", hours: 6 },
          { membershipId: "m-ben", hours: 4 },
        ],
      },
      "HOURS_X_POINTS",
    );

    expect(rows.map((r) => r.cents)).toEqual([7500, 2500]);
  });

  it.each([
    { totalCents: 10000, hours: [1, 1, 1] },
    { totalCents: 12345, hours: [7, 5.5, 3] },
    { totalCents: 1, hours: [2, 3, 4] },
  ])("shares always sum to the total ($totalCents)", ({ totalCents, hours }) => {
    const rows = computeShiftSplit(
      ROSTER,
      {
        totalCents,
        entries: ROSTER.map((m, i) => ({ membershipId: m.membershipId, hours: hours[i] })),
      },
      "HOURS_X_POINTS",
    );

    expect(rows.reduce((acc, r) => acc + r.cents, 0)).toBe(totalCents);
  });

  it("rejects a membership that is not on the venue's roster (other venue, manager, made up)", () => {
    expect(() =>
      computeShiftSplit(
        ROSTER,
        {
          totalCents: 100,
          entries: [
            { membershipId: "m-sam", hours: 4 },
            { membershipId: "m-other-venue", hours: 4 },
          ],
        },
        "HOURS_X_POINTS",
      ),
    ).toThrow(NotOnRosterError);
  });
});

describe("computeShiftSplit with the venue's pooling rule (#26 AC3)", () => {
  const SAM_6H_BEN_4H = {
    totalCents: 10000,
    entries: [
      { membershipId: "m-sam", hours: 6 },
      { membershipId: "m-ben", hours: 4 },
    ],
  };

  it("HOURS: splits by hours only and shows 1 point for everyone", () => {
    const rows = computeShiftSplit(ROSTER, SAM_6H_BEN_4H, "HOURS");

    expect(rows.map(({ hours, points, cents }) => ({ hours, points, cents }))).toEqual([
      { hours: 6, points: 1, cents: 6000 },
      { hours: 4, points: 1, cents: 4000 },
    ]);
  });

  it("POINTS: splits by role points for anyone who worked, showing their real hours", () => {
    const rows = computeShiftSplit(ROSTER, SAM_6H_BEN_4H, "POINTS");

    expect(rows.map(({ hours, points, cents }) => ({ hours, points, cents }))).toEqual([
      { hours: 6, points: 1, cents: 6667 },
      { hours: 4, points: 0.5, cents: 3333 },
    ]);
  });

  it("HOURS_X_POINTS: splits by hours × role points", () => {
    const rows = computeShiftSplit(ROSTER, SAM_6H_BEN_4H, "HOURS_X_POINTS");

    expect(rows.map((r) => r.cents)).toEqual([7500, 2500]);
  });

  it("HOURS: a member whose role has 0 points still shares by hours (no zero-weight error)", () => {
    const zeroPoints: RosterMember[] = [
      {
        membershipId: "m-sam",
        role: "STAFF",
        name: "Sam",
        staffRoleId: "sr-trainee",
        staffRoleName: "Trainee",
        points: 0,
        supervisor: false,
      },
    ];
    const rows = computeShiftSplit(
      zeroPoints,
      { totalCents: 500, entries: [{ membershipId: "m-sam", hours: 3 }] },
      "HOURS",
    );

    expect(rows.map((r) => r.cents)).toEqual([500]);
  });
});

describe("splitErrorMessage (security-reviewer Low #4)", () => {
  const GENERIC = "Could not split the tips for this shift";

  it("shows our own message for a member who is not on the roster", () => {
    expect(splitErrorMessage(new NotOnRosterError())).toBe(
      "Pick each staff member from this venue's staff list",
    );
  });

  it("explains a positive total where every weight is zero, without naming anyone", () => {
    let thrown: unknown;
    try {
      computeShiftSplit(
        ROSTER,
        {
          totalCents: 100,
          entries: [{ membershipId: "m-sam", hours: 0 }],
        },
        "HOURS_X_POINTS",
      );
    } catch (error) {
      thrown = error;
    }

    expect(splitErrorMessage(thrown)).toBe(
      "Every weight is zero: enter hours for at least one staff member",
    );
  });

  it("hides raw engine messages that interpolate ids (e.g. negative role points)", () => {
    const badRoster: RosterMember[] = [
      {
        membershipId: "m-secret-id",
        role: "STAFF",
        name: "Sam",
        staffRoleId: "sr-server",
        staffRoleName: "Server",
        points: -1,
        supervisor: false,
      },
    ];
    let thrown: unknown;
    try {
      computeShiftSplit(
        badRoster,
        {
          totalCents: 100,
          entries: [{ membershipId: "m-secret-id", hours: 4 }],
        },
        "HOURS_X_POINTS",
      );
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(Error);
    expect(splitErrorMessage(thrown)).toBe(GENERIC);
  });

  it.each([new Error("connect ECONNREFUSED 10.0.0.5:5432"), "boom", undefined])(
    "returns a generic message for anything else (%s)",
    (error) => {
      expect(splitErrorMessage(error)).toBe(GENERIC);
    },
  );
});

describe("previewFingerprint (#61 AC1)", () => {
  const rows = computeShiftSplit(
    ROSTER,
    {
      totalCents: 10000,
      entries: [
        { membershipId: "m-sam", hours: 6 },
        { membershipId: "m-ben", hours: 4 },
      ],
    },
    "HOURS_X_POINTS",
  );

  it("lists each row's membership, points and cents in order", () => {
    expect(previewFingerprint(rows)).toBe("m-sam:1:7500|m-ben:0.5:2500");
  });

  it("changes when a row's points or cents change", () => {
    const edited = rows.map((row, i) => (i === 1 ? { ...row, points: 0.75 } : row));
    expect(previewFingerprint(edited)).not.toBe(previewFingerprint(rows));
  });
});

describe("computeShiftSplit passes each member's real role to the engine (#61 AC2)", () => {
  it("rejects a roster member whose membership role is MANAGER", () => {
    const roster: RosterMember[] = [ROSTER[0], { ...ROSTER[1], role: "MANAGER" }];

    expect(() =>
      computeShiftSplit(
        roster,
        {
          totalCents: 10000,
          entries: [
            { membershipId: "m-sam", hours: 6 },
            { membershipId: "m-sky", hours: 4 },
          ],
        },
        "HOURS_X_POINTS",
      ),
    ).toThrow();
  });
});

describe("computeShiftSplit keeps managers, owners and supervisors out of the pool (#27)", () => {
  it.each([
    { name: "a supervisor", member: { ...ROSTER[1], supervisor: true } },
    { name: "a MANAGER", member: { ...ROSTER[1], role: "MANAGER" as const } },
    { name: "an OWNER", member: { ...ROSTER[1], role: "OWNER" as const } },
  ])("refuses $name with the tip-pool message", ({ member }) => {
    let thrown: unknown;
    try {
      computeShiftSplit(
        [ROSTER[0], member],
        {
          totalCents: 10000,
          entries: [
            { membershipId: "m-sam", hours: 6 },
            { membershipId: member.membershipId, hours: 4 },
          ],
        },
        "HOURS",
      );
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(TipPoolExcludedError);
    expect(splitErrorMessage(thrown)).toBe(TIP_POOL_EXCLUSION_MESSAGE);
  });
});

describe("computeShiftSplit rows carry the leftover cent (#28 AC4)", () => {
  it("marks the row that got the cent left over after rounding down", () => {
    const rows = computeShiftSplit(
      ROSTER,
      {
        totalCents: 101,
        entries: [
          { membershipId: "m-sky", hours: 1 },
          { membershipId: "m-sam", hours: 1 },
        ],
      },
      "HOURS",
    );

    expect(
      rows.map(({ membershipId, cents, leftoverCents }) => ({
        membershipId,
        cents,
        leftoverCents,
      })),
    ).toEqual([
      { membershipId: "m-sky", cents: 50, leftoverCents: 0 },
      { membershipId: "m-sam", cents: 51, leftoverCents: 1 },
    ]);
  });
});

describe("splitShift with the venue's set-aside (#32)", () => {
  const BAR_ROSTER: RosterMember[] = [
    {
      membershipId: "m-sam",
      role: "STAFF",
      name: "Sam",
      staffRoleId: "sr-server",
      staffRoleName: "Server",
      points: 1,
      supervisor: false,
    },
    {
      membershipId: "m-bo",
      role: "STAFF",
      name: "Bo",
      staffRoleId: "sr-bar",
      staffRoleName: "Bar",
      points: 1,
      supervisor: false,
    },
    {
      membershipId: "m-bea",
      role: "STAFF",
      name: "Bea",
      staffRoleId: "sr-bar",
      staffRoleName: "Bar",
      points: 1,
      supervisor: false,
    },
  ];
  const INPUT = {
    totalCents: 40000,
    entries: [
      { membershipId: "m-sam", hours: 6 },
      { membershipId: "m-bo", hours: 6 },
      { membershipId: "m-bea", hours: 4 },
    ],
  };
  const BAR = { staffRoleId: "sr-bar", staffRoleName: "Bar", percent: 10 };

  it("gives the set-aside role its percentage and reports it", () => {
    const { rows, setAside } = splitShift(BAR_ROSTER, INPUT, "HOURS_X_POINTS", BAR);

    expect(rows.map((row) => [row.membershipId, row.cents])).toEqual([
      ["m-sam", 36000],
      ["m-bo", 2400],
      ["m-bea", 1600],
    ]);
    expect(setAside).toEqual({
      staffRoleName: "Bar",
      percent: 10,
      cents: 4000,
      membershipIds: ["m-bo", "m-bea"],
    });
  });

  it("reports no set-aside when nobody in the role worked", () => {
    const { rows, setAside } = splitShift(
      BAR_ROSTER,
      { totalCents: 10000, entries: [{ membershipId: "m-sam", hours: 6 }] },
      "HOURS_X_POINTS",
      BAR,
    );

    expect(rows.map((row) => row.cents)).toEqual([10000]);
    expect(setAside).toBeNull();
  });

  it("without a set-aside, matches computeShiftSplit", () => {
    expect(splitShift(BAR_ROSTER, INPUT, "HOURS", null)).toEqual({
      rows: computeShiftSplit(BAR_ROSTER, INPUT, "HOURS"),
      setAside: null,
    });
  });

  it("the preview fingerprint changes with the set-aside", () => {
    const withBar = splitShift(BAR_ROSTER, INPUT, "HOURS_X_POINTS", BAR);
    const without = splitShift(BAR_ROSTER, INPUT, "HOURS_X_POINTS", null);

    expect(previewFingerprint(withBar.rows, withBar.setAside)).not.toBe(
      previewFingerprint(without.rows, without.setAside),
    );
    expect(previewFingerprint(without.rows, null)).toBe(previewFingerprint(without.rows));
  });
});
