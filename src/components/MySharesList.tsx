import type { MyShare } from "@/server/shifts/my-shares";

interface MySharesListProps {
  shares: MyShare[];
}

/** The signed-in staff member's shares on approved shifts. */
export function MySharesList({ shares }: MySharesListProps): React.JSX.Element {
  void shares;
  return <></>;
}
