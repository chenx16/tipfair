/** State returned by the `approveShift` server action to `useActionState`. */
export type ApproveState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "approved"; shiftId: string };

export const initialApproveState: ApproveState = { status: "idle" };
