import "dotenv/config";
import { defineConfig, env } from "prisma/config";

/**
 * Prisma CLI config (migrate, db seed, generate).
 * The CLI uses DIRECT_URL (Neon direct connection) because migrations cannot run
 * through the pooler. The app connects with the pooled DATABASE_URL in src/server/db.ts.
 */
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: env("DIRECT_URL"),
  },
});
