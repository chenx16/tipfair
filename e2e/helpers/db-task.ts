/**
 * Database tasks for signed-in e2e tests, run with tsx (`tsx e2e/helpers/db-task.ts <task> ...`)
 * because Playwright loads specs as CommonJS and the generated Prisma 7 client is ESM-only.
 * Uses DATABASE_URL from the environment: a local or CI test database, never Neon.
 *
 *   create-user <email> <name>   creates a user who has never signed in
 *   create-session <email>       adds a 1-hour Auth.js database session; prints its token
 */
import { randomBytes } from "node:crypto";
import { createPrismaClient } from "../../src/server/db";

async function main(): Promise<void> {
  const [task, email, name] = process.argv.slice(2);
  const db = createPrismaClient();
  try {
    if (task === "create-user") {
      await db.user.create({ data: { email, name } });
    } else if (task === "create-session") {
      const user = await db.user.findUniqueOrThrow({ where: { email }, select: { id: true } });
      const sessionToken = randomBytes(32).toString("hex");
      await db.session.create({
        data: { sessionToken, userId: user.id, expires: new Date(Date.now() + 60 * 60 * 1000) },
      });
      process.stdout.write(sessionToken);
    } else {
      throw new Error(`Unknown task: ${task}`);
    }
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
