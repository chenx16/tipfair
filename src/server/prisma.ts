import { createPrismaClient } from "./db";
import type { PrismaClient } from "./generated/prisma/client";

const globalForPrisma = globalThis as typeof globalThis & { tipfairPrisma?: PrismaClient };

/**
 * The app's shared PrismaClient, created on first use (not at import, so `next build`
 * works without DATABASE_URL). Kept on globalThis so dev hot reloads reuse one pool.
 */
export function getPrisma(): PrismaClient {
  globalForPrisma.tipfairPrisma ??= createPrismaClient();
  return globalForPrisma.tipfairPrisma;
}
