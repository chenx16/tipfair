import "dotenv/config";
import { defineConfig } from "prisma/config";
import { resolveDirectUrl } from "./src/server/config/prisma-cli-url";

/**
 * Prisma CLI config (migrate, db seed, generate).
 * The CLI uses DIRECT_URL (Neon direct connection) because migrations cannot run
 * through the pooler. The app connects with the pooled DATABASE_URL in src/server/db.ts.
 * DIRECT_URL is optional for `prisma generate` (postinstall), so `npm install` works
 * without a .env; migrate/db/studio fail with a clear error when it is missing.
 */
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: resolveDirectUrl(process.env, process.argv.slice(2)),
  },
});
