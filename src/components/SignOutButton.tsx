import { signOutOfTipFair } from "@/server/auth/actions";

export function SignOutButton(): React.JSX.Element {
  return (
    <form action={signOutOfTipFair}>
      <button
        type="submit"
        className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
      >
        Sign out
      </button>
    </form>
  );
}
