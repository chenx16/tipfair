import { describe, expect, it } from "vitest";
import { staffRoleSchema } from "./staff-role-schema";

const firstError = (input: unknown) =>
  staffRoleSchema.safeParse(input).error?.issues.map((i) => [i.path.join("."), i.message])[0];

describe("staffRoleSchema (#26 AC2: owner adds and edits staff roles)", () => {
  it.each([
    [
      { name: "Server", points: "1" },
      { name: "Server", points: 1 },
    ],
    [
      { name: "  Busser ", points: "0.5" },
      { name: "Busser", points: 0.5 },
    ],
    [
      { name: "Bar", points: " 1.25 " },
      { name: "Bar", points: 1.25 },
    ],
    [
      { name: "Host", points: "0.01" },
      { name: "Host", points: 0.01 },
    ],
    [
      { name: "Lead", points: "99.99" },
      { name: "Lead", points: 99.99 },
    ],
  ])("accepts %o", (input, expected) => {
    expect(staffRoleSchema.parse(input)).toEqual(expected);
  });

  it("drops unknown fields such as a venueId", () => {
    expect(staffRoleSchema.parse({ name: "Server", points: "1", venueId: "venue-b" })).toEqual({
      name: "Server",
      points: 1,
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
