import Link from "next/link";
import { SignInButton } from "@/components/SignInButton";

export default function Home() {
  return (
    <>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-8 px-6 py-24 text-center">
        <div className="flex flex-col gap-4">
          <h1 className="text-4xl font-semibold tracking-tight">TipFair</h1>
          <p className="text-lg text-zinc-600 dark:text-zinc-400">
            Split pooled tips fairly and transparently. Owners set the pooling rules, managers enter
            each shift&apos;s tips and hours, and staff see exactly how their share was calculated.
          </p>
        </div>
        <SignInButton />
        <p className="text-sm text-zinc-500">
          TipFair records tip splits. It never moves real money.
        </p>
      </main>
      {/* Outside <main> so browsers expose it as the page's contentinfo landmark. */}
      <footer className="flex justify-center gap-4 pb-8 text-sm text-zinc-500">
        <Link className="underline" href="/privacy">
          Privacy
        </Link>
        <Link className="underline" href="/terms">
          Terms
        </Link>
      </footer>
    </>
  );
}
