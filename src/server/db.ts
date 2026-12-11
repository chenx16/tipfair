import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client";

type Env = Record<string, string | undefined>;

/**
 * Creates a PrismaClient for the pooled Neon connection in DATABASE_URL.
 * The URL comes from the environment only, never from code. Migrations use
 * DIRECT_URL instead (see prisma.config.ts). Does not connect until the first query.
 */
export function createPrismaClient(env: Env = process.env): PrismaClient {
  const connectionString = env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set");
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}
