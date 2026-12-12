import { describe, expect, it } from "vitest";
import {
  correctionPreviewSchema,
  correctionSaveSchema,
  formDataToCorrectionInput,
} from "./shift-correction-schema";

const VALID = {
  venueId: "venue-a",
  shiftId: "shift-1",
  total: "120.50",
  entries: [
    { membershipId: "m-sam", hours: "6" },
    { membershipId: "m-ben", hours: "0" },
  ],
  reason: "Ben left early; tips recounted",
};

describe("correctionPreviewSchema (#31 AC1)", () => {
  it("converts the total to cents and the hours to numbers", () => {
    expect(correctionPreviewSchema.parse(VALID)).toEqual({
      venueId: "venue-a",
      shiftId: "shift-1",
      totalCents: 12050,
      entries: [
        { membershipId: "m-sam", hours: 6 },
        { membershipId: "m-ben", hours: 0 },
      ],
    });
  });

  it.each([
    ["a bad shift id", { shiftId: "../x" }, "shiftId"],
    ["a negative total", { total: "-1" }, "total"],
    [
      "hours with 3 decimals",
      { entries: [{ membershipId: "m-sam", hours: "1.234" }] },
      "entries.0.hours",
    ],
    [
      "the same member twice",
      {
        entries: [
          { membershipId: "m-sam", hours: "1" },
          { membershipId: "m-sam", hours: "2" },
        ],
      },
      "entries.1.membershipId",
    ],
  ])("rejects %s", (_name, change, path) => {
    const result = correctionPreviewSchema.safeParse({ ...VALID, ...change });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path.join("."))).toContain(path);
  });
});

describe("correctionSaveSchema (#31 AC2)", () => {
  it("keeps the trimmed reason", () => {
    expect(correctionSaveSchema.parse({ ...VALID, reason: "  Recount  " }).reason).toBe("Recount");
  });

  it.each([
    ["missing", ""],
    ["too short", "ab"],
    ["too long", "x".repeat(501)],
  ])("rejects a reason that is %s", (_name, reason) => {
    const result = correctionSaveSchema.safeParse({ ...VALID, reason });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path.join("."))).toContain("reason");
  });
});

describe("formDataToCorrectionInput (#31)", () => {
  it("reads ids, total, rows and reason from the form", () => {
    const form = new FormData();
    form.set("venueId", "venue-a");
    form.set("shiftId", "shift-1");
    form.set("total", "120.50");
    form.set("entries.1.membershipId", "m-ben");
    form.set("entries.1.hours", "0");
    form.set("entries.0.membershipId", "m-sam");
    form.set("entries.0.hours", "6");
    form.set("reason", "Recount");

    expect(formDataToCorrectionInput(form)).toEqual({ ...VALID, reason: "Recount" });
  });
});
