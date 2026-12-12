import { describe, expect, it } from "vitest";
import {
  assertNotOwnShift,
  CorrectionMembersError,
  correctedSnapshot,
  NoRuleRecordedError,
  OwnShiftError,
  recalculateShift,
  recalculateShiftSplit,
  savedSnapshot,
  type SavedShift,
} from "./shift-correction";

/** Sam Server 6h × 1.0 and Ben Busser 4h × 0.5, $100.00 → 7500 / 2500. */
function saved(ruleType: SavedShift["ruleType"] = "HOURS_X_POINTS"): SavedShift {
  return {
    id: "shift-1",
    date: "2026-12-11",
    totalCents: 10000,
    ruleType,
    setAsidePercent: null,
    version: "2026-12-11T20:00:00.000Z",
    entries: [
      {
        membershipId: "m-sam",
        name: "Sam Server",
        hours: 6,
        points: 1,
        cents: 7500,
        inSetAside: false,
      },
      {
        membershipId: "m-ben",
        name: "Ben Busser",
        hours: 4,
        points: 0.5,
        cents: 2500,
        inSetAside: false,
      },
    ],
  };
}

describe("recalculateShift (#31 AC1)", () => {
  it("recalculates with the corrected hours under the shift's rule and saved points", () => {
    const rows = recalculateShift(saved(), {
      totalCents: 9000,
      entries: [
        { membershipId: "m-sam", hours: 6 },
        { membershipId: "m-ben", hours: 6 }, // 6 × 1 : 6 × 0.5 = 2 : 1
      ],
    });

    expect(rows).toEqual([
      {
        membershipId: "m-sam",
        name: "Sam Server",
        role: "STAFF",
        hours: 6,
        points: 1,
        cents: 6000,
        leftoverCents: 0,
      },
      {
        membershipId: "m-ben",
        name: "Ben Busser",
        role: "STAFF",
        hours: 6,
        points: 0.5,
        cents: 3000,
        leftoverCents: 0,
      },
    ]);
  });

  it("keeps the shift's own rule: under POINTS, hours only decide who worked", () => {
    const rows = recalculateShift(saved("POINTS"), {
      totalCents: 9000,
      entries: [
        { membershipId: "m-sam", hours: 1 },
        { membershipId: "m-ben", hours: 8 },
      ],
    });

    expect(rows.map((row) => row.cents)).toEqual([6000, 3000]);
  });

  it("lets a member's hours go to 0 (no share)", () => {
    const rows = recalculateShift(saved(), {
      totalCents: 10000,
      entries: [
        { membershipId: "m-sam", hours: 6 },
        { membershipId: "m-ben", hours: 0 },
      ],
    });

    expect(rows.map((row) => row.cents)).toEqual([10000, 0]);
  });

  it("refuses a shift approved before its rule was recorded", () => {
    expect(() =>
      recalculateShift(saved(null), {
        totalCents: 10000,
        entries: [
          { membershipId: "m-sam", hours: 6 },
          { membershipId: "m-ben", hours: 4 },
        ],
      }),
    ).toThrow(NoRuleRecordedError);
  });

  it.each([
    ["a missing member", [{ membershipId: "m-sam", hours: 6 }]],
    [
      "an added member",
      [
        { membershipId: "m-sam", hours: 6 },
        { membershipId: "m-ben", hours: 4 },
        { membershipId: "m-ann", hours: 2 },
      ],
    ],
    [
      "a swapped member",
      [
        { membershipId: "m-sam", hours: 6 },
        { membershipId: "m-ann", hours: 4 },
      ],
    ],
  ])("refuses %s", (_name, entries) => {
    expect(() => recalculateShift(saved(), { totalCents: 10000, entries })).toThrow(
      CorrectionMembersError,
    );
  });
});

describe("audit snapshots (#31 AC2)", () => {
  it("records total, hours and cents per member before and after", () => {
    expect(savedSnapshot(saved())).toEqual({
      totalCents: 10000,
      entries: [
        { membershipId: "m-sam", hours: 6, cents: 7500 },
        { membershipId: "m-ben", hours: 4, cents: 2500 },
      ],
      setAside: null,
    });

    const rows = recalculateShift(saved(), {
      totalCents: 9000,
      entries: [
        { membershipId: "m-sam", hours: 6 },
        { membershipId: "m-ben", hours: 6 },
      ],
    });
    expect(correctedSnapshot(9000, rows)).toEqual({
      totalCents: 9000,
      entries: [
        { membershipId: "m-sam", hours: 6, cents: 6000 },
        { membershipId: "m-ben", hours: 6, cents: 3000 },
      ],
      setAside: null,
    });
  });
});

describe("audit snapshots record the set-aside (#32 security review Low 2)", () => {
  const withBussers = (): SavedShift => ({
    ...saved(),
    setAsidePercent: 10,
    entries: [
      {
        membershipId: "m-sam",
        name: "Sam Server",
        hours: 6,
        points: 1,
        cents: 9000,
        inSetAside: false,
      },
      {
        membershipId: "m-ben",
        name: "Ben Busser",
        hours: 4,
        points: 0.5,
        cents: 1000,
        inSetAside: true,
      },
    ],
  });

  it("records the set-aside that applied before the correction", () => {
    expect(savedSnapshot(withBussers()).setAside).toEqual({ percent: 10, cents: 1000 });
  });

  it("records that the set-aside dropped out when the group's hours go to 0", () => {
    const split = recalculateShiftSplit(withBussers(), {
      totalCents: 10000,
      entries: [
        { membershipId: "m-sam", hours: 6 },
        { membershipId: "m-ben", hours: 0 },
      ],
    });

    expect(correctedSnapshot(10000, split.rows, split.setAside).setAside).toBeNull();
    expect(
      correctedSnapshot(
        12000,
        recalculateShiftSplit(withBussers(), {
          totalCents: 12000,
          entries: [
            { membershipId: "m-sam", hours: 6 },
            { membershipId: "m-ben", hours: 4 },
          ],
        }).rows,
        { staffRoleName: "Set-aside", percent: 10, cents: 1200, membershipIds: ["m-ben"] },
      ).setAside,
    ).toEqual({ percent: 10, cents: 1200 });
  });
});

describe("assertNotOwnShift (#31 security review Low 1)", () => {
  it("refuses a caller who has an entry on the shift (e.g. promoted to MANAGER since)", () => {
    expect(() => assertNotOwnShift(saved(), "m-ben")).toThrow(OwnShiftError);
  });

  it("allows a caller who did not work the shift", () => {
    expect(() => assertNotOwnShift(saved(), "m-mgr")).not.toThrow();
  });
});

describe("recalculateShiftSplit keeps the shift's set-aside (#32)", () => {
  const withBussers = (): SavedShift => ({
    ...saved(),
    setAsidePercent: 10,
    entries: saved().entries.map((entry) => ({
      ...entry,
      inSetAside: entry.membershipId === "m-ben",
    })),
  });

  it("gives the saved set-aside group its percentage of the corrected total", () => {
    const { rows, setAside } = recalculateShiftSplit(withBussers(), {
      totalCents: 20000,
      entries: [
        { membershipId: "m-sam", hours: 6 },
        { membershipId: "m-ben", hours: 4 },
      ],
    });

    expect(rows.map((row) => row.cents)).toEqual([18000, 2000]);
    expect(setAside).toMatchObject({ percent: 10, cents: 2000, membershipIds: ["m-ben"] });
  });

  it("without a saved set-aside, matches recalculateShift", () => {
    const input = {
      totalCents: 9000,
      entries: [
        { membershipId: "m-sam", hours: 6 },
        { membershipId: "m-ben", hours: 6 },
      ],
    };
    expect(recalculateShiftSplit(saved(), input)).toEqual({
      rows: recalculateShift(saved(), input),
      setAside: null,
    });
  });
});
