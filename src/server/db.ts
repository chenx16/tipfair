import { PrismaClient } from "./generated/prisma/client";

type Env = Record<string, string | undefined>;

/** Creates a PrismaClient for the pooled Neon connection in DATABASE_URL. */
export function createPrismaClient(env: Env = process.env): PrismaClient {
  void env;
  throw new Error("not implemented");
}
