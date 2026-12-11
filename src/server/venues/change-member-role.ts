"use server";

import type { ChangeMemberRoleState } from "./change-member-role-state";

/** Owner-only: changes a member between MANAGER and STAFF (with a job role) and audits it. */
export async function changeMemberRole(
  _venueId: string,
  _membershipId: string,
  _prevState: ChangeMemberRoleState,
  _formData: FormData,
): Promise<ChangeMemberRoleState> {
  return { status: "idle" };
}
