// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, NotSignedInError } from "../auth/role-guard";
import { savePoolingRule } from "./save-pooling-rule";
import { initialSettingsFormState } from "./settings-form-state";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  findUnique: vi.fn(),
  upsert: vi.fn(),
  auditLogCreate: vi.fn(),
  lockVenue: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("../auth/require-role", () => ({ requireRole: mocks.requireRole }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("../prisma", () => {
  // The current rule is read inside the transaction, after locking the venue row (#26 review Low 3).
  const tx = {
    $queryRaw: mocks.lockVenue,
    poolingRule: { findUnique: mocks.findUnique, upsert: mocks.upsert },
    auditLog: { create: mocks.auditLogCreate },
  };
  return {
    getPrisma: () => ({
      $transaction: (fn: (t: typeof tx) => Promise<unknown>) => fn(tx),
    }),
  };
});

const OWNER = { id: "m-owner", userId: "u-owner", venueId: "venue-a", role: "OWNER" };

function save(type: string, venueId = "venue-a") {
  const form = new FormData();
  form.set("type", type);
  return savePoolingRule(venueId, initialSettingsFormState, form);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.requireRole.mockResolvedValue(OWNER);
  mocks.findUnique.mockResolvedValue({ type: "HOURS_X_POINTS" });
  mocks.upsert.mockResolvedValue({});
  mocks.auditLogCreate.mockResolvedValue({});
  mocks.lockVenue.mockResolvedValue([{ id: "venue-a" }]);
});

describe("savePoolingRule (#26 AC1: owner chooses a rule type)", () => {
  it("saves the rule for the owner's venue and writes an audit row", async () => {
    await expect(save("HOURS")).resolves.toEqual({ status: "saved" });

    expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER"]);
    expect(mocks.findUnique).toHaveBeenCalledWith({
      where: { venueId: "venue-a" },
      select: { type: true },
    });
    expect(mocks.upsert).toHaveBeenCalledWith({
      where: { venueId: "venue-a" },
      create: { venueId: "venue-a", type: "HOURS" },
      update: { type: "HOURS" },
    });
    expect(mocks.auditLogCreate).toHaveBeenCalledWith({
      data: {
        venueId: "venue-a",
        actorId: "u-owner",
        action: "pooling_rule.changed",
        entityType: "PoolingRule",
        entityId: "venue-a",
        before: { type: "HOURS_X_POINTS" },
        after: { type: "HOURS" },
      },
    });
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("creates the rule for a venue that has none, recording before as null", async () => {
    mocks.findUnique.mockResolvedValue(null);

    await expect(save("POINTS")).resolves.toEqual({ status: "saved" });

    expect(mocks.auditLogCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ before: { type: null }, after: { type: "POINTS" } }),
    });
  });

  it("writes nothing when the type is unchanged", async () => {
    await expect(save("HOURS_X_POINTS")).resolves.toEqual({ status: "saved" });

    expect(mocks.upsert).not.toHaveBeenCalled();
    expect(mocks.auditLogCreate).not.toHaveBeenCalled();
  });

  it("rejects an unknown rule type with a field error and writes nothing", async () => {
    await expect(save("EVERYONE_EQUAL")).resolves.toEqual({
      status: "invalid",
      fieldErrors: { type: "Choose a pooling rule" },
    });
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("returns a generic error when the database write fails", async () => {
    mocks.upsert.mockRejectedValue(new Error("db down"));

    await expect(save("HOURS")).resolves.toEqual({
      status: "invalid",
      fieldErrors: {},
      formError: "Could not save the pooling rule. Please try again.",
    });
  });
});

describe("only the OWNER can change rules (#26 AC5)", () => {
  it("rethrows unexpected errors from the guard", async () => {
    mocks.requireRole.mockRejectedValue(new Error("db down"));

    await expect(save("HOURS")).rejects.toThrow("db down");
  });

  it.each([
    ["a MANAGER", new ForbiddenError()],
    ["a STAFF member", new ForbiddenError()],
    ["an owner of another venue", new ForbiddenError()],
    ["a signed-out user", new NotSignedInError()],
  ])("rejects %s and writes nothing", async (_who, error) => {
    mocks.requireRole.mockRejectedValue(error);

    await expect(save("HOURS")).resolves.toEqual({
      status: "invalid",
      fieldErrors: {},
      formError:
        error instanceof NotSignedInError
          ? "Sign in to change settings"
          : "You can't change this venue's settings",
    });
    expect(mocks.requireRole).toHaveBeenCalledWith("venue-a", ["OWNER"]);
    expect(mocks.findUnique).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
    expect(mocks.auditLogCreate).not.toHaveBeenCalled();
  });
});

describe("concurrent saves (#26 security review Low 3)", () => {
  it("locks the owner's venue row before reading the current rule", async () => {
    await save("HOURS");

    expect(mocks.lockVenue).toHaveBeenCalledTimes(1);
    const [sql, ...params] = mocks.lockVenue.mock.calls[0];
    expect((sql as TemplateStringsArray).join("?")).toMatch(
      /FROM "Venue" WHERE "id" = \? FOR UPDATE/,
    );
    expect(params).toEqual(["venue-a"]);
    expect(mocks.lockVenue.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.findUnique.mock.invocationCallOrder[0],
    );
  });
});
