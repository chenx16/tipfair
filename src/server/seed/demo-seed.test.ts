import { describe, expect, it } from "vitest";
import { buildDemoSeed, type DemoPerson } from "./demo-seed";

function withRole(people: DemoPerson[], role: DemoPerson["role"]): DemoPerson[] {
  return people.filter((person) => person.role === role);
}

describe("buildDemoSeed (AC4)", () => {
  it("creates one named venue with 1 OWNER, 1 MANAGER and 3 STAFF", () => {
    const seed = buildDemoSeed();
    expect(seed.venue.name).not.toBe("");
    expect(withRole(seed.people, "OWNER")).toHaveLength(1);
    expect(withRole(seed.people, "MANAGER")).toHaveLength(1);
    expect(withRole(seed.people, "STAFF")).toHaveLength(3);
    expect(seed.people).toHaveLength(5);
  });

  it("defines staff roles Server 1.0 and Busser 0.5", () => {
    expect(buildDemoSeed().staffRoles).toEqual([
      { name: "Server", points: 1 },
      { name: "Busser", points: 0.5 },
    ]);
  });

  it("assigns 2 Servers and 1 Busser to the staff", () => {
    const staffRoles = withRole(buildDemoSeed().people, "STAFF").map((p) => p.staffRole);
    expect(staffRoles.sort()).toEqual(["Busser", "Server", "Server"]);
  });

  it("gives the owner and manager no staff role, so they never share in the pool", () => {
    const { people } = buildDemoSeed();
    const nonStaff = [...withRole(people, "OWNER"), ...withRole(people, "MANAGER")];
    expect(nonStaff.map((p) => p.staffRole)).toEqual([undefined, undefined]);
  });

  it("uses unique emails and an hours × points pooling rule", () => {
    const seed = buildDemoSeed();
    const emails = seed.people.map((p) => p.email);
    expect(new Set(emails).size).toBe(emails.length);
    expect(emails.every((email) => email.endsWith("@example.com"))).toBe(true);
    expect(seed.poolingRuleType).toBe("HOURS_X_POINTS");
  });
});
