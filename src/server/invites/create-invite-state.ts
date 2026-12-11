import type { MembershipRole } from "../generated/prisma/enums";

/** Raw values of the invite form, as submitted. */
export interface InviteFormValues {
  email: string;
  role: string;
  staffRoleId: string;
}

/** State returned by the `createInvite` server action to `useActionState`. */
export type CreateInviteState =
  | { status: "idle" }
  | {
      status: "invalid";
      values: InviteFormValues;
      fieldErrors: Record<string, string>;
      formError?: string;
    }
  | {
      status: "created";
      email: string;
      role: MembershipRole;
      /** Path of the invite link, e.g. /invites/<token>. Shown once; only its hash is stored. */
      link: string;
    };

export const initialCreateInviteState: CreateInviteState = { status: "idle" };
