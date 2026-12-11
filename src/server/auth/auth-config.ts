import type { NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import type { PrismaClient } from "../generated/prisma/client";

type AdapterClient = Parameters<typeof PrismaAdapter>[0];

/**
 * Builds the Auth.js config: Google sign-in, Prisma adapter, database sessions.
 * AUTH_SECRET, AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET are read from env by Auth.js itself.
 */
export function buildAuthConfig(prisma: PrismaClient): NextAuthConfig {
  return {
    // Our client is generated to a custom path (Prisma 7); its shape matches what the adapter uses.
    adapter: PrismaAdapter(prisma as unknown as AdapterClient),
    providers: [Google],
    session: { strategy: "database" },
    pages: { signIn: "/" },
    callbacks: {
      signIn() {
        return true;
      },
      session({ session, user }) {
        session.user.id = user.id;
        return session;
      },
    },
  };
}
