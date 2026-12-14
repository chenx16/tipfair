import Link from "next/link";
import { SignInButton } from "@/components/SignInButton";

const ROLES = [
  {
    role: "Owner",
    title: "Set the rule once",
    text: "Pick hours, role points or both, with a live preview before anything is saved.",
  },
  {
    role: "Manager",
    title: "Enter a shift in a minute",
    text: "Total tips and hours in, a split that adds up to the cent out. Approve when it looks right.",
  },
  {
    role: "Staff",
    title: "See exactly why",
    text: "Your share, your hours, your weight and the leftover-cent rule, for every shift.",
  },
];

const SAMPLE = [
  { name: "Sam · Server", hours: "6h", share: "$46.15" },
  { name: "Sky · Server", hours: "5h", share: "$38.46" },
  { name: "Ben · Busser", hours: "4h", share: "$15.39", extra: "+1¢" },
];

export default function Home() {
  return (
    <>
      <main className="landing flex-1">
        <div className="landing-hero">
          <div className="mx-auto grid w-full max-w-5xl items-center gap-12 px-6 py-20 md:grid-cols-2">
            <div className="flex flex-col gap-6">
              <span className="w-fit rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-amber-300">
                For small restaurants &amp; cafés
              </span>
              <h1 className="landing-title">TipFair</h1>
              <p className="text-lg leading-relaxed text-slate-300">
                Split pooled tips fairly and transparently. Owners set the pooling rules, managers
                enter each shift&apos;s tips and hours, and staff see exactly how their share was
                calculated.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <SignInButton />
              </div>
              <p className="text-sm text-slate-400">
                TipFair records tip splits. It never moves real money.
              </p>
            </div>
            <div className="landing-card" aria-hidden="true">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="text-sm font-semibold text-slate-900">Friday dinner shift</span>
                <span className="text-sm font-semibold text-teal-700">$100.00</span>
              </div>
              <ul className="flex flex-col divide-y divide-slate-100">
                {SAMPLE.map((row) => (
                  <li key={row.name} className="flex items-center justify-between py-3 text-sm">
                    <span className="text-slate-700">{row.name}</span>
                    <span className="flex items-center gap-3">
                      <span className="text-slate-400">{row.hours}</span>
                      <span className="font-semibold tabular-nums text-slate-900">{row.share}</span>
                      {row.extra && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700">
                          {row.extra}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="rounded-lg bg-teal-50 px-3 py-2 text-xs text-teal-800">
                Shares add up to the total, to the cent. Managers and owners never get a share.
              </p>
            </div>
          </div>
        </div>
        <div className="mx-auto grid w-full max-w-5xl gap-5 px-6 py-14 md:grid-cols-3">
          {ROLES.map((item) => (
            <div key={item.role} className="feature-card">
              <span className="role-badge w-fit" data-role={item.role.toUpperCase()}>
                {item.role}
              </span>
              <h2 className="text-lg font-semibold text-slate-900">{item.title}</h2>
              <p className="text-sm leading-relaxed text-slate-600">{item.text}</p>
            </div>
          ))}
        </div>
      </main>
      {/* Outside <main> so browsers expose it as the page's contentinfo landmark. */}
      <footer className="flex justify-center gap-6 border-t border-slate-200 py-6 text-sm text-slate-500">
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
