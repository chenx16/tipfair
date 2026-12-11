import type { Metadata } from "next";
import { ContactLink, LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy — TipFair",
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="December 11, 2026">
      <p>
        TipFair is a student demo app for splitting pooled tips. It records tip splits but never
        moves real money. This page explains what we store and why.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Google sign-in:</strong> we use your Google name and email address to sign you in
          and show who you are to your venue. Google also sends your Google account ID, a profile
          picture link and sign-in tokens; our sign-in library stores them to link your account, but
          TipFair does not use them for anything else.
        </li>
        <li>
          <strong>What you enter:</strong> venues, memberships and roles, invites, shifts, hours,
          tip totals and the resulting shares, plus an audit log of changes.
        </li>
        <li>
          <strong>Cookies:</strong> only the ones needed for sign-in and security (your session and
          CSRF protection). We use no analytics or advertising cookies.
        </li>
      </ul>

      <h2>Where it is stored</h2>
      <p>
        Data is stored in a PostgreSQL database hosted by Neon, and the app runs on Vercel, which
        keeps short-lived request logs (such as IP address and browser). We do not sell or share
        your data with anyone else.
      </p>

      <h2>Who can see it</h2>
      <p>
        Members of a venue see that venue&apos;s data according to their role. Staff see only their
        own shares.
      </p>

      <h2>Deleting your data</h2>
      <p>
        Email <ContactLink /> to ask for your account and data to be deleted.
      </p>
    </LegalPage>
  );
}
