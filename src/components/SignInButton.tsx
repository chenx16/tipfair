import { signInWithGoogle } from "@/server/auth/actions";

export function SignInButton(): React.JSX.Element {
  return (
    <form action={signInWithGoogle}>
      <button
        type="submit"
        className="rounded-full bg-foreground px-6 py-3 font-medium text-background transition-colors hover:bg-zinc-700 dark:hover:bg-zinc-300"
      >
        Sign in with Google
      </button>
    </form>
  );
}
