/** State returned by the `createVenue` server action to `useActionState`. */
export type CreateVenueState =
  | { status: "idle" }
  | {
      status: "invalid";
      values: { name: string };
      /** Keyed by form field name, e.g. "name". */
      fieldErrors: Record<string, string>;
      /** A whole-form error, e.g. the database was unreachable. */
      formError?: string;
    };

export const initialCreateVenueState: CreateVenueState = { status: "idle" };
