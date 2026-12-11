import Link from "next/link";
import type { ReactNode } from "react";

export const CONTACT_EMAIL = "chendoris0804@gmail.com";

export function ContactLink(): ReactNode {
  return (
    <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>
      {CONTACT_EMAIL}
    </a>
  );
}

type LegalPageProps = {
  title: string;
  updated: string;
  children: ReactNode;
};

/** Shared layout for the public /privacy and /terms pages. */
export function LegalPage({ title, updated, children }: LegalPageProps): ReactNode {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-16 text-zinc-700 dark:text-zinc-300 [&_h2]:mt-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-zinc-900 dark:[&_h2]:text-zinc-100 [&_ul]:list-disc [&_ul]:pl-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          {title}
        </h1>
        <p className="text-sm text-zinc-500">Last updated: {updated}</p>
      </div>
      {children}
      <Link className="text-sm underline" href="/">
        ← Back to TipFair
      </Link>
    </main>
  );
}
