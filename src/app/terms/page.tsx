import type { Metadata } from "next";
import Link from "next/link";
import { ContactLink, LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Terms of Use — TipFair",
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Use" updated="December 11, 2026">
      <p>TipFair is a student demo app. By signing in you agree to these terms.</p>

      <h2>What TipFair does</h2>
      <p>
        TipFair calculates and records how pooled tips are split. It never moves real money: paying
        staff is up to the venue.
      </p>

      <h2>No warranty</h2>
      <p>
        The app is provided as is, for demonstration only, with no guarantee of availability or
        accuracy. Do not rely on it for payroll, tax or legal compliance. Data may be reset at any
        time.
      </p>

      <h2>Acceptable use</h2>
      <p>
        Do not try to access other venues&apos; data, break the app, or enter other people&apos;s
        personal information without their permission.
      </p>

      <h2>Privacy</h2>
      <p>
        See the{" "}
        <Link className="underline" href="/privacy">
          Privacy Policy
        </Link>{" "}
        for what we store.
      </p>

      <h2>Contact</h2>
      <p>
        Questions: <ContactLink />
      </p>
    </LegalPage>
  );
}
