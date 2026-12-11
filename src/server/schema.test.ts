// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

const schema = readFileSync(join(process.cwd(), "prisma/schema.prisma"), "utf8");

interface Field {
  name: string;
  /** Base type without `?` or `[]`, e.g. "Int", "MembershipRole". */
  type: string;
}

/** Returns the body of a `model` or `enum` block, or undefined if it does not exist. */
function blockBody(kind: "model" | "enum", name: string): string | undefined {
  const match = new RegExp(`^${kind} ${name} \\{([^}]*)\\}`, "m").exec(schema);
  return match?.[1];
}

function modelNames(): string[] {
  return [...schema.matchAll(/^model (\w+) \{/gm)].map((m) => m[1]);
}

/** Field lines of a model (skips blank lines, comments and @@ attributes). */
function fieldsOf(model: string): Field[] {
  return (blockBody("model", model) ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("//") && !line.startsWith("@@"))
    .map((line) => {
      const [name, rawType] = line.split(/\s+/);
      return { name, type: rawType.replace(/[?[\]]/g, "") };
    });
}

function fieldType(model: string, field: string): string | undefined {
  return fieldsOf(model).find((f) => f.name === field)?.type;
}

function enumValues(name: string): string[] {
  return (blockBody("enum", name) ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("//"));
}

describe("prisma schema models (AC1)", () => {
  it("defines every model", () => {
    expect(modelNames()).toEqual(
      expect.arrayContaining([
        "User",
        "Venue",
        "Membership",
        "StaffRole",
        "PoolingRule",
        "Shift",
        "ShiftEntry",
        "ShiftShare",
        "AuditLog",
      ]),
    );
  });

  it("Membership links user, venue and an OWNER/MANAGER/STAFF role", () => {
    expect(fieldType("Membership", "userId")).toBe("String");
    expect(fieldType("Membership", "venueId")).toBe("String");
    expect(fieldType("Membership", "role")).toBe("MembershipRole");
    expect(enumValues("MembershipRole")).toEqual(["OWNER", "MANAGER", "STAFF"]);
    expect(blockBody("model", "Membership")).toMatch(/@@unique\(\[userId, venueId\]\)/);
  });

  it("StaffRole has a name and points", () => {
    expect(fieldType("StaffRole", "name")).toBe("String");
    expect(fieldType("StaffRole", "points")).toBe("Decimal");
  });
});
