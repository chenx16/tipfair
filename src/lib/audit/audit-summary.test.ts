import { describe, expect, it } from "vitest";
import { summarizeAudit, type AuditNames } from "./audit-summary";

const NAMES: AuditNames = {
  members: { "m-sam": "Sam Server", "m-ben": "Ben Busser", "m-sky": "Sky Server" },
  roles: { "r-server": "Server", "r-busser": "Busser" },
  shiftDates: { "shift-1": "2026-12-12" },
};

function shift(before: unknown, after: unknown): ReturnType<typeof summarizeAudit> {
  return summarizeAudit({ action: "shift.corrected", entityId: "shift-1", before, after }, NAMES);
}

describe("summarizeAudit: shift corrected (#75 AC1)", () => {
  it("shows the total and each changed staff line by name, in dollars and hours", () => {
    expect(
      shift(
        {
          totalCents: 10692,
          entries: [
            { membershipId: "m-sam", hours: 6, cents: 8019 },
            { membershipId: "m-ben", hours: 4, cents: 2673 },
          ],
          setAside: null,
        },
        {
          totalCents: 10696,
          entries: [
            { membershipId: "m-sam", hours: 6, cents: 8022 },
            { membershipId: "m-ben", hours: 4, cents: 2674 },
          ],
          setAside: null,
        },
      ),
    ).toEqual({
      title: "Shift corrected",
      subject: "Shift on 2026-12-12",
      lines: [
        "Total tips: $106.92 → $106.96",
        "Sam Server: 6h, $80.19 → 6h, $80.22",
        "Ben Busser: 4h, $26.73 → 4h, $26.74",
      ],
    });
  });

  it("leaves out unchanged staff and an unchanged total", () => {
    const summary = shift(
      {
        totalCents: 10000,
        entries: [
          { membershipId: "m-sam", hours: 6, cents: 7500 },
          { membershipId: "m-ben", hours: 4, cents: 2500 },
        ],
        setAside: null,
      },
      {
        totalCents: 10000,
        entries: [
          { membershipId: "m-sam", hours: 5.5, cents: 7333 },
          { membershipId: "m-ben", hours: 4, cents: 2667 },
        ],
        setAside: null,
      },
    );

    expect(summary?.lines).toEqual([
      "Sam Server: 6h, $75.00 → 5.5h, $73.33",
      "Ben Busser: 4h, $25.00 → 4h, $26.67",
    ]);
  });

  it("marks staff added or removed with a dash, and names unknown members as removed", () => {
    const summary = shift(
      {
        totalCents: 100,
        entries: [{ membershipId: "m-gone", hours: 2, cents: 100 }],
        setAside: null,
      },
      {
        totalCents: 100,
        entries: [{ membershipId: "m-sky", hours: 3, cents: 100 }],
        setAside: null,
      },
    );

    expect(summary?.lines).toEqual(["removed member: 2h, $1.00 → —", "Sky Server: — → 3h, $1.00"]);
  });

  it("shows a set-aside change as percent and amount", () => {
    const entries = [{ membershipId: "m-sam", hours: 6, cents: 9000 }];
    const summary = shift(
      { totalCents: 10000, entries, setAside: null },
      { totalCents: 10000, entries, setAside: { percent: 10, cents: 1000 } },
    );

    expect(summary?.lines).toEqual(["Set-aside: none → 10% ($10.00)"]);
  });

  it("says just 'Shift' when the shift's date is unknown", () => {
    const snapshot = { totalCents: 1, entries: [], setAside: null };
    const summary = summarizeAudit(
      { action: "shift.corrected", entityId: "shift-x", before: snapshot, after: snapshot },
      NAMES,
    );

    expect(summary?.subject).toBe("Shift");
  });
});

describe("summarizeAudit: shift corrected before set-asides existed (#75 AC1)", () => {
  it("summarises an older snapshot with no setAside key", () => {
    const summary = shift(
      { totalCents: 13676, entries: [{ membershipId: "m-sam", hours: 6, cents: 10257 }] },
      { totalCents: 13680, entries: [{ membershipId: "m-sam", hours: 6, cents: 10260 }] },
    );

    expect(summary?.lines).toEqual([
      "Total tips: $136.76 → $136.80",
      "Sam Server: 6h, $102.57 → 6h, $102.60",
    ]);
  });
});

describe("summarizeAudit: pooling rule changed (#75 AC1)", () => {
  it("names the rules by their labels", () => {
    expect(
      summarizeAudit(
        {
          action: "pooling_rule.changed",
          entityId: "venue-a",
          before: { type: "HOURS_X_POINTS" },
          after: { type: "HOURS" },
        },
        NAMES,
      ),
    ).toEqual({
      title: "Pooling rule changed",
      subject: "Pooling rule",
      lines: ["Rule: Hours × role points → Hours only"],
    });
  });

  it("shows 'none' for a venue that had no saved rule", () => {
    const summary = summarizeAudit(
      {
        action: "pooling_rule.changed",
        entityId: "venue-a",
        before: { type: null },
        after: { type: "POINTS" },
      },
      NAMES,
    );

    expect(summary?.lines).toEqual(["Rule: none → Role points only"]);
  });

  it("shows a set-aside change with the job role's name (rule builder)", () => {
    const summary = summarizeAudit(
      {
        action: "pooling_rule.changed",
        entityId: "venue-a",
        before: { type: "HOURS_X_POINTS", setAside: null },
        after: { type: "HOURS_X_POINTS", setAside: { staffRoleId: "r-busser", percent: 10 } },
      },
      NAMES,
    );

    expect(summary?.lines).toEqual(["Set-aside: none → 10% for Busser"]);
  });
});

describe("summarizeAudit: job roles (#75 AC1)", () => {
  it("describes a new job role", () => {
    expect(
      summarizeAudit(
        {
          action: "staff_role.created",
          entityId: "r-host",
          before: null,
          after: { name: "Host", points: 0.75, isSupervisor: false },
        },
        NAMES,
      ),
    ).toEqual({
      title: "Job role added",
      subject: "Host",
      lines: ["New job role: Host, 0.75 points"],
    });
  });

  it("marks a new supervisor role", () => {
    const summary = summarizeAudit(
      {
        action: "staff_role.created",
        entityId: "r-lead",
        before: null,
        after: { name: "Lead", points: 1, isSupervisor: true },
      },
      NAMES,
    );

    expect(summary?.lines).toEqual(["New job role: Lead, 1.00 points, supervisor"]);
  });

  it("lists only the changed fields of an updated job role", () => {
    expect(
      summarizeAudit(
        {
          action: "staff_role.updated",
          entityId: "r-busser",
          before: { name: "Busser", points: 0.5, isSupervisor: false },
          after: { name: "Busser", points: 0.75, isSupervisor: true },
        },
        NAMES,
      ),
    ).toEqual({
      title: "Job role updated",
      subject: "Busser",
      lines: ["Points: 0.50 → 0.75", "Supervisor: no → yes"],
    });
  });

  it("shows a rename", () => {
    const summary = summarizeAudit(
      {
        action: "staff_role.updated",
        entityId: "r-busser",
        before: { name: "Busser", points: 0.5, isSupervisor: false },
        after: { name: "Runner", points: 0.5, isSupervisor: false },
      },
      NAMES,
    );

    expect(summary?.subject).toBe("Runner");
    expect(summary?.lines).toEqual(["Name: Busser → Runner"]);
  });
});

describe("summarizeAudit: job roles saved before the supervisor flag existed (#75 AC1)", () => {
  it("summarises a created role with no isSupervisor key", () => {
    const summary = summarizeAudit(
      {
        action: "staff_role.created",
        entityId: "r-bar",
        before: null,
        after: { name: "Bartender", points: 0.75 },
      },
      NAMES,
    );

    expect(summary?.lines).toEqual(["New job role: Bartender, 0.75 points"]);
  });

  it("summarises an update with no isSupervisor key", () => {
    const summary = summarizeAudit(
      {
        action: "staff_role.updated",
        entityId: "r-bar",
        before: { name: "Bartender", points: 0.75 },
        after: { name: "Bartender", points: 1 },
      },
      NAMES,
    );

    expect(summary?.lines).toEqual(["Points: 0.75 → 1.00"]);
  });
});

describe("summarizeAudit: member role changed (#75 AC1)", () => {
  it("shows the role and job role by name", () => {
    expect(
      summarizeAudit(
        {
          action: "membership.role_changed",
          entityId: "m-ben",
          before: { role: "STAFF", staffRoleId: "r-busser" },
          after: { role: "MANAGER", staffRoleId: null },
        },
        NAMES,
      ),
    ).toEqual({
      title: "Member role changed",
      subject: "Ben Busser",
      lines: ["Role: STAFF → MANAGER", "Job role: Busser → none"],
    });
  });

  it("names an unknown member or job role as removed (never another venue's data)", () => {
    const summary = summarizeAudit(
      {
        action: "membership.role_changed",
        entityId: "m-other-venue",
        before: { role: "STAFF", staffRoleId: "r-other-venue" },
        after: { role: "STAFF", staffRoleId: "r-server" },
      },
      NAMES,
    );

    expect(summary?.subject).toBe("removed member");
    expect(summary?.lines).toEqual(["Job role: removed role → Server"]);
  });
});

describe("summarizeAudit falls back to raw JSON (#75 AC1)", () => {
  it.each([
    ["an unknown action", { action: "venue.renamed", before: { a: 1 }, after: { a: 2 } }],
    [
      "a shift snapshot of the wrong shape",
      { action: "shift.corrected", before: { total: 1 }, after: {} },
    ],
    [
      "a job role with text points",
      {
        action: "staff_role.updated",
        before: null,
        after: { name: "X", points: "1", isSupervisor: false },
      },
    ],
    [
      "a member role that is not a role",
      {
        action: "membership.role_changed",
        before: { role: "BOSS", staffRoleId: null },
        after: { role: "STAFF", staffRoleId: null },
      },
    ],
  ])("returns null for %s", (_name, row) => {
    expect(summarizeAudit({ entityId: "x", ...row }, NAMES)).toBeNull();
  });
});

describe("summarizeAudit: venue and member management", () => {
  it("summarizes a venue rename", () => {
    expect(
      summarizeAudit(
        {
          action: "venue.renamed",
          entityId: "venue-a",
          before: { name: "Corner Café" },
          after: { name: "Corner Bistro" },
        },
        NAMES,
      ),
    ).toEqual({
      title: "Venue renamed",
      subject: "Corner Bistro",
      lines: ["Name: Corner Café → Corner Bistro"],
    });
  });

  it("summarizes a venue deletion", () => {
    expect(
      summarizeAudit(
        {
          action: "venue.deleted",
          entityId: "venue-a",
          before: { name: "Corner Café" },
          after: { archivedAt: "2026-12-14T10:00:00.000Z" },
        },
        NAMES,
      ),
    ).toEqual({ title: "Venue deleted", subject: "Corner Café", lines: [] });
  });

  it("summarizes a removed member with the role they had", () => {
    expect(
      summarizeAudit(
        {
          action: "membership.removed",
          entityId: "m-ben",
          before: { role: "STAFF", staffRoleId: "r-busser" },
          after: { removedAt: "2026-12-14T10:00:00.000Z" },
        },
        NAMES,
      ),
    ).toEqual({
      title: "Member removed",
      subject: "Ben Busser",
      lines: ["Role: STAFF", "Job role: Busser"],
    });
  });

  it("summarizes a revoked invite", () => {
    expect(
      summarizeAudit(
        {
          action: "invite.revoked",
          entityId: "inv-1",
          before: { email: "new@example.com", role: "STAFF" },
          after: { revokedAt: "2026-12-14T10:00:00.000Z" },
        },
        NAMES,
      ),
    ).toEqual({ title: "Invite revoked", subject: "new@example.com", lines: ["Role: STAFF"] });
  });
});

