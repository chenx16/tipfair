import { describe, expect, it } from "vitest";
import { createVenueSchema } from "./venue-schema";

describe("createVenueSchema (#23 AC1)", () => {
  it("accepts a venue name and trims it", () => {
    expect(createVenueSchema.parse({ name: "  Corner Café  " })).toEqual({ name: "Corner Café" });
  });

  it("rejects an empty or blank name", () => {
    const result = createVenueSchema.safeParse({ name: "   " });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("Venue name is required");
  });

  it("rejects a name longer than 80 characters", () => {
    const result = createVenueSchema.safeParse({ name: "x".repeat(81) });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("Venue name must be at most 80 characters");
  });

  it("drops fields that are not part of the form", () => {
    expect(createVenueSchema.parse({ name: "Bistro", role: "OWNER", userId: "u-9" })).toEqual({
      name: "Bistro",
    });
  });
});
