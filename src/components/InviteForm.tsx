"use client";

export interface InviteFormProps {
  venueId: string;
  staffRoles: Array<{ id: string; name: string }>;
}

/** Owner form: invite someone by email as MANAGER or STAFF; shows the invite link once. */
export function InviteForm(_props: InviteFormProps): React.JSX.Element {
  return <form />;
}
