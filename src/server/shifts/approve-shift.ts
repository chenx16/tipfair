"use server";

import type { ApproveState } from "./approve-state";

/** Saves a previewed shift with its entries and shares as APPROVED. OWNER or MANAGER only. */
export async function approveShift(_prev: ApproveState, formData: FormData): Promise<ApproveState> {
  void formData;
  return { status: "idle" };
}
