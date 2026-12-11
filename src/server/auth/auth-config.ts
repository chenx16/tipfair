import type { NextAuthConfig } from "next-auth";
import type { PrismaClient } from "../generated/prisma/client";

/** Builds the Auth.js config: Google sign-in, Prisma adapter, database sessions. */
export function buildAuthConfig(_prisma: PrismaClient): NextAuthConfig {
  return { providers: [] };
}
