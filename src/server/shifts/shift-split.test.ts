import { describe, expect, it } from "vitest";
import type { RosterMember } from "./shift-roster";
import { computeShiftSplit, NotOnRosterError } from "./shift-split";

const ROSTER: RosterMember[] = [
  { membershipId: "m-sam", name: "Sam Server", staffRoleName: "Server", points: 1 },
  { membershipId: "m-sky", name: "Sky Server", staffRoleName: "Server", points: 1 },
  { membershipId: "m-ben", name: "Ben Busser", staffRoleName: "Busser", points: 0.5 },
];

describe("computeShiftSplit (#24 AC2)", () => {
  it("weights by hours × role points from the roster: Server 1.0 gets 2× Busser 0.5", () => {
    const rows = computeShiftSplit(ROSTER, {
      totalCents: 9000,
      entries: [
        { membershipId: "m-sam", hours: 5 },
        { membershipId: "m-ben", hours: 5 },
      ],
    });

    expect(rows).toEqual([
      {
        membershipId: "m-sam",
        name: "Sam Server",
        role: "STAFF",
        hours: 5,
        points: 1,
        cents: 6000,
      },
      {
        membershipId: "m-ben",
        name: "Ben Busser",
        role: "STAFF",
        hours: 5,
        points: 0.5,
        cents: 3000,
      },
    ]);
  });

  it("splits $100 across Sam 6h and Ben 4h as $75.00 / $25.00", () => {
    const rows = computeShiftSplit(ROSTER, {
      totalCents: 10000,
      entries: [
        { membershipId: "m-sam", hours: 6 },
        { membershipId: "m-ben", hours: 4 },
      ],
    });

    expect(rows.map((r) => r.cents)).toEqual([7500, 2500]);
  });

  it.each([
    { totalCents: 10000, hours: [1, 1, 1] },
    { totalCents: 12345, hours: [7, 5.5, 3] },
    { totalCents: 1, hours: [2, 3, 4] },
  ])("shares always sum to the total ($totalCents)", ({ totalCents, hours }) => {
    const rows = computeShiftSplit(ROSTER, {
      totalCents,
      entries: ROSTER.map((m, i) => ({ membershipId: m.membershipId, hours: hours[i] })),
    });

    expect(rows.reduce((acc, r) => acc + r.cents, 0)).toBe(totalCents);
  });

  it("rejects a membership that is not on the venue's roster (other venue, manager, made up)", () => {
    expect(() =>
      computeShiftSplit(ROSTER, {
        totalCents: 100,
        entries: [
          { membershipId: "m-sam", hours: 4 },
          { membershipId: "m-other-venue", hours: 4 },
        ],
      }),
    ).toThrow(NotOnRosterError);
  });
});
