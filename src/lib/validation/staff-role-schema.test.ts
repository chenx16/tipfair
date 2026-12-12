import { describe, expect, it } from "vitest";
import { staffRoleSchema } from "./staff-role-schema";

const firstError = (input: unknown) =>
  staffRoleSchema.safeParse(input).error?.issues.map((i) => [i.path.join("."), i.message])[0];

describe("staffRoleSchema (#26 AC2: owner adds and edits staff roles)", () => {
  it.each([
    [
      { name: "Server", points: "1" },
      { name: "Server", points: 1, isSupervisor: false },
    ],
    [
      { name: "  Busser ", points: "0.5" },
      { name: "Busser", points: 0.5, isSupervisor: false },
    ],
    [
      { name: "Bar", points: " 1.25 " },
      { name: "Bar", points: 1.25, isSupervisor: false },
    ],
    [
      { name: "Host", points: "0.01" },
      { name: "Host", points: 0.01, isSupervisor: false },
    ],
    [
      { name: "Lead", points: "99.99" },
      { name: "Lead", points: 99.99, isSupervisor: false },
    ],
  ])("accepts %o", (input, expected) => {
    expect(staffRoleSchema.parse(input)).toEqual(expected);
  });

  it("drops unknown fields such as a venueId", () => {
    expect(staffRoleSchema.parse({ name: "Server", points: "1", venueId: "venue-b" })).toEqual({
      name: "Server",
      points: 1,
      isSupervisor: false,
    });
  });

  it.each([
    [{ name: "", points: "1" }, ["name", "Role name is required"]],
    [{ name: "   ", points: "1" }, ["name", "Role name is required"]],
    [{ name: "x".repeat(41), points: "1" }, ["name", "Role name must be at most 40 characters"]],
  ])("rejects a bad name %o", (input, expected) => {
    expect(firstError(input)).toEqual(expected);
  });

  it.each(["", "abc", "1.234", "-1", "1e1", "0x10", "1,5", null])(
    "rejects points that are not a number with at most 2 decimals (%s)",
    (points) => {
      expect(firstError({ name: "Server", points })).toEqual([
        "points",
        "Points must be a number with at most 2 decimals",
      ]);
    },
  );

  it.each(["0", "0.00", "100", "123.5"])("rejects points out of range (%s)", (points) => {
    expect(firstError({ name: "Server", points })).toEqual([
      "points",
      "Points must be between 0.01 and 99.99",
    ]);
  });
});

describe("staffRoleSchema supervisor checkbox (#27)", () => {
  it("reads a ticked supervisor checkbox", () => {
    expect(staffRoleSchema.parse({ name: "Shift lead", points: "1", isSupervisor: "on" })).toEqual({
      name: "Shift lead",
      points: 1,
      isSupervisor: true,
    });
  });

  it.each([null, undefined])("reads an unticked checkbox (%s) as not a supervisor", (value) => {
    expect(staffRoleSchema.parse({ name: "Server", points: "1", isSupervisor: value })).toEqual({
      name: "Server",
      points: 1,
      isSupervisor: false,
    });
  });

  it("rejects any other supervisor value", () => {
    expect(firstError({ name: "Server", points: "1", isSupervisor: "yes" })?.[0]).toBe(
      "isSupervisor",
    );
  });
});
