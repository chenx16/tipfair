import { describe, expect, it } from "vitest";
import { createInviteSchema } from "./invite-schema";

function errorsOf(input: unknown): Record<string, string> {
  const result = createInviteSchema.safeParse(input);
  if (result.success) return {};
  return Object.fromEntries(result.error.issues.map((i) => [i.path.join("."), i.message]));
}

describe("createInviteSchema (#23 AC2)", () => {
  it("accepts a STAFF invite with a job role and lowercases the email", () => {
    expect(
      createInviteSchema.parse({ email: " Sam@Example.COM ", role: "STAFF", staffRoleId: "sr-1" }),
    ).toEqual({ email: "sam@example.com", role: "STAFF", staffRoleId: "sr-1" });
  });

  it("accepts a MANAGER invite and drops any job role (managers get no tip points)", () => {
    expect(
      createInviteSchema.parse({ email: "m@example.com", role: "MANAGER", staffRoleId: "sr-1" }),
    ).toEqual({ email: "m@example.com", role: "MANAGER", staffRoleId: null });
  });

  it("rejects an invalid email", () => {
    expect(errorsOf({ email: "not-an-email", role: "STAFF", staffRoleId: "sr-1" })).toEqual({
      email: "Enter a valid email address",
    });
  });

  it("only allows MANAGER or STAFF, never OWNER", () => {
    expect(errorsOf({ email: "a@example.com", role: "OWNER", staffRoleId: null })).toEqual({
      role: "Choose MANAGER or STAFF",
    });
  });

  it("requires a job role for STAFF", () => {
    expect(errorsOf({ email: "a@example.com", role: "STAFF", staffRoleId: "" })).toEqual({
      staffRoleId: "Choose a job role for staff",
    });
  });

  it("rejects a malformed job role id", () => {
    expect(errorsOf({ email: "a@example.com", role: "STAFF", staffRoleId: "'; drop" })).toEqual({
      staffRoleId: "Choose a job role for staff",
    });
  });
});
