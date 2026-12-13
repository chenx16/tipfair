// @vitest-environment node
import { describe, expect, it } from "vitest";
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

  it("StaffRole can be marked supervisor, which keeps its members out of the tip pool (#27)", () => {
    expect(fieldType("StaffRole", "isSupervisor")).toBe("Boolean");
    expect(blockBody("model", "StaffRole")).toMatch(/isSupervisor\s+Boolean\s+@default\(false\)/);
  });

  it("PoolingRule can set aside a percentage for one job role (#32)", () => {
    const body = blockBody("model", "PoolingRule");
    expect(body).toMatch(/setAsideStaffRoleId\s+String\?/);
    expect(body).toMatch(/setAsidePercent\s+Int\?/);
    expect(body).toMatch(
      /setAsideStaffRole\s+StaffRole\?\s+@relation\(fields: \[setAsideStaffRoleId\], references: \[id\], onDelete: SetNull\)/,
    );
  });

  it("Shift records its set-aside percent and each entry whether it was in the set-aside (#32)", () => {
    expect(blockBody("model", "Shift")).toMatch(/setAsidePercent\s+Int\?/);
    expect(blockBody("model", "ShiftEntry")).toMatch(/inSetAside\s+Boolean\s+@default\(false\)/);
  });

  it("Shift stores a unique, optional approval key, so a replayed approve saves nothing (#46)", () => {
    expect(blockBody("model", "Shift")).toMatch(/approvalKey\s+String\?\s+@unique/);
  });

  it("Shift records which pooling rule split it; null for shifts approved before #29", () => {
    expect(fieldType("Shift", "ruleType")).toBe("PoolingRuleType");
    expect(blockBody("model", "Shift")).toMatch(/ruleType\s+PoolingRuleType\?/);
  });

  it("ShiftShare records how many leftover cents the share got (#28 AC5)", () => {
    expect(fieldType("ShiftShare", "leftoverCents")).toBe("Int");
    expect(blockBody("model", "ShiftShare")).toMatch(/leftoverCents\s+Int\s+@default\(0\)/);
  });
});

describe("Auth.js adapter models (#18 AC1)", () => {
  it("defines the Auth.js Account, Session and VerificationToken models", () => {
    expect(modelNames()).toEqual(
      expect.arrayContaining(["Account", "Session", "VerificationToken"]),
    );
  });

  it("Account links a user to a provider account", () => {
    for (const field of ["userId", "type", "provider", "providerAccountId"]) {
      expect({ field, type: fieldType("Account", field) }).toEqual({ field, type: "String" });
    }
    expect(fieldType("Account", "expires_at")).toBe("Int");
    expect(blockBody("model", "Account")).toMatch(/@@id\(\[provider, providerAccountId\]\)/);
  });

  it("Session stores a unique token, its user and an expiry", () => {
    expect(fieldType("Session", "sessionToken")).toBe("String");
    expect(blockBody("model", "Session")).toMatch(/sessionToken\s+String\s+@unique/);
    expect(fieldType("Session", "userId")).toBe("String");
    expect(fieldType("Session", "expires")).toBe("DateTime");
  });

  it("VerificationToken is keyed by identifier and token", () => {
    expect(fieldType("VerificationToken", "expires")).toBe("DateTime");
    expect(blockBody("model", "VerificationToken")).toMatch(/@@id\(\[identifier, token\]\)/);
  });

  it("User has accounts and sessions", () => {
    expect(fieldType("User", "accounts")).toBe("Account");
    expect(fieldType("User", "sessions")).toBe("Session");
  });
});

describe("Invite model (#23 AC0)", () => {
  it("stores a venue invite with an email, a role and an optional job role", () => {
    expect(modelNames()).toContain("Invite");
    expect(fieldType("Invite", "venueId")).toBe("String");
    expect(fieldType("Invite", "email")).toBe("String");
    expect(fieldType("Invite", "role")).toBe("MembershipRole");
    expect(fieldType("Invite", "staffRoleId")).toBe("String");
  });

  it("keeps only a unique token hash, never the token itself", () => {
    expect(blockBody("model", "Invite")).toMatch(/tokenHash\s+String\s+@unique/);
    expect(fieldsOf("Invite").map((f) => f.name)).not.toContain("token");
  });

  it("expires, is single-use and records who invited", () => {
    expect(fieldType("Invite", "expiresAt")).toBe("DateTime");
    expect(fieldType("Invite", "acceptedAt")).toBe("DateTime");
    expect(fieldType("Invite", "invitedById")).toBe("String");
  });
});

describe("prisma schema money fields (AC2)", () => {
  const allFields = (): Array<Field & { model: string }> =>
    modelNames().flatMap((model) => fieldsOf(model).map((f) => ({ ...f, model })));

  it("stores shift totals and shares as integer cents", () => {
    expect(fieldType("Shift", "totalCents")).toBe("Int");
    expect(fieldType("ShiftShare", "amountCents")).toBe("Int");
  });

  it("every *Cents field is Int", () => {
    const centsFields = allFields().filter((f) => f.name.endsWith("Cents"));
    expect(centsFields.length).toBeGreaterThan(0);
    for (const f of centsFields) {
      expect({ field: `${f.model}.${f.name}`, type: f.type }).toEqual({
        field: `${f.model}.${f.name}`,
        type: "Int",
      });
    }
  });

  it("has no Float fields and uses Decimal only for points and hours", () => {
    const fractional = allFields()
      .filter((f) => f.type === "Float" || f.type === "Decimal")
      .map((f) => `${f.model}.${f.name}:${f.type}`);
    expect(fractional.sort()).toEqual(
      ["ShiftEntry.hours:Decimal", "ShiftEntry.points:Decimal", "StaffRole.points:Decimal"].sort(),
    );
  });
});
