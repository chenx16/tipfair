import { signOutOfTipFair } from "@/server/auth/actions";

interface SignOutButtonProps {
  /** "header" matches the site header's "My dashboard" pill (#105). */
  variant?: "default" | "header";
}

const CLASS_NAMES: Record<NonNullable<SignOutButtonProps["variant"]>, string> = {
  default:
    "rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900",
  header: "header-link",
};

export function SignOutButton({ variant = "default" }: SignOutButtonProps): React.JSX.Element {
  return (
    <form action={signOutOfTipFair}>
      <button type="submit" className={CLASS_NAMES[variant]}>
        Sign out
      </button>
    </form>
  );
}
