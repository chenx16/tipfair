// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createVenue } from "./create-venue";
import { initialCreateVenueState } from "./create-venue-state";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  venueCreate: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT ${path}`);
  }),
}));

vi.mock("../auth/current-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("../prisma", () => ({ getPrisma: () => ({ venue: { create: mocks.venueCreate } }) }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

const USER = { id: "u-1", name: "Olivia", email: "olivia@example.com" };

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.requireUser.mockResolvedValue(USER);
  mocks.venueCreate.mockResolvedValue({ id: "v-new" });
});

describe("createVenue (#23 AC1)", () => {
  it("creates the venue with the signed-in user as OWNER and opens its members page", async () => {
    await expect(
      createVenue(initialCreateVenueState, form({ name: " Corner Café " })),
    ).rejects.toThrow("NEXT_REDIRECT /venues/v-new/members");

    expect(mocks.venueCreate).toHaveBeenCalledTimes(1);
    const { data } = mocks.venueCreate.mock.calls[0][0];
    expect(data.name).toBe("Corner Café");
    expect(data.memberships).toEqual({ create: { userId: "u-1", role: "OWNER" } });
  });

  it("seeds the default job roles (Server 1.0, Busser 0.5) and an hours × points rule", async () => {
    await createVenue(initialCreateVenueState, form({ name: "Bistro" })).catch(() => {});

    const { data } = mocks.venueCreate.mock.calls[0][0];
    expect(data.staffRoles).toEqual({
      create: [
        { name: "Server", points: 1 },
        { name: "Busser", points: 0.5 },
      ],
    });
    expect(data.poolingRule).toEqual({ create: { type: "HOURS_X_POINTS" } });
  });

  it("takes the owner from the session, never from the form", async () => {
    await createVenue(
      initialCreateVenueState,
      form({ name: "Bistro", userId: "u-attacker", role: "STAFF" }),
    ).catch(() => {});

    const { data } = mocks.venueCreate.mock.calls[0][0];
    expect(data.memberships).toEqual({ create: { userId: "u-1", role: "OWNER" } });
  });

  it("returns a field error and writes nothing for an invalid name", async () => {
    const state = await createVenue(initialCreateVenueState, form({ name: "  " }));

    expect(state).toEqual({
      status: "invalid",
      values: { name: "  " },
      fieldErrors: { name: "Venue name is required" },
    });
    expect(mocks.venueCreate).not.toHaveBeenCalled();
  });

  it("writes nothing for a signed-out user (requireUser redirects)", async () => {
    mocks.requireUser.mockRejectedValue(new Error("NEXT_REDIRECT /"));

    await expect(createVenue(initialCreateVenueState, form({ name: "Bistro" }))).rejects.toThrow(
      "NEXT_REDIRECT /",
    );
    expect(mocks.venueCreate).not.toHaveBeenCalled();
  });

  it("returns a generic error when the database write fails", async () => {
    mocks.venueCreate.mockRejectedValue(new Error("connection refused at 10.0.0.1"));

    const state = await createVenue(initialCreateVenueState, form({ name: "Bistro" }));

    expect(state).toEqual({
      status: "invalid",
      values: { name: "Bistro" },
      fieldErrors: {},
      formError: "Could not create the venue. Please try again.",
    });
  });
});
