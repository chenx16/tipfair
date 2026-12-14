import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { HeaderSignOut } from "@/components/HeaderSignOut";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TipFair",
  description: "Split pooled tips fairly and transparently.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <header className="site-header">
          <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-6">
            <Link href="/dashboard" className="flex items-center gap-2.5" aria-label="TipFair home">
              <span className="brand-mark" aria-hidden="true">
                TF
              </span>
              <span className="text-base font-semibold tracking-tight">TipFair</span>
            </Link>
            <nav aria-label="Main" className="flex items-center gap-4">
              <span className="hidden text-xs text-slate-400 md:block">
                Fair, transparent tip pooling
              </span>
              <Link href="/dashboard" className="header-link">
                My dashboard
              </Link>
              <Suspense fallback={null}>
                <HeaderSignOut />
              </Suspense>
            </nav>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
