/** State returned by the `approveShift` server action to `useActionState`. */
export type ApproveState =
  | { status: "idle" }
  | { status: "error"; message: string }
  /** `alreadyApproved`: this previewed shift was approved before; nothing new was saved (#46). */
  | { status: "approved"; shiftId: string; alreadyApproved?: true };

export const initialApproveState: ApproveState = { status: "idle" };
