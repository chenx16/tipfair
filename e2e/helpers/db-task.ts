/**
 * Database tasks for signed-in e2e tests, run with tsx (`tsx e2e/helpers/db-task.ts <task> ...`)
 * because Playwright loads specs as CommonJS and the generated Prisma 7 client is ESM-only.
 * Uses DATABASE_URL from the environment: a local or CI test database, never Neon.
 *
 *   create-user <email> <name>   creates a user who has never signed in
 *   create-session <email>       adds a 1-hour Auth.js database session; prints its token
 *   create-shares <email> <count> <year>
 *                                adds <count> APPROVED one-person shifts at the seeded Demo Café,
 *                                one per day from Jan 1 of <year>, each giving that staff member
 *                                a share of 100 + i cents (#74 paging tests)
 */
import { randomBytes } from "node:crypto";
import { createPrismaClient } from "../../src/server/db";

async function main(): Promise<void> {
  const [task, email, name, extra] = process.argv.slice(2);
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
    } else if (task === "create-shares") {
      await createShares(db, email, Number(name), Number(extra));
    } else {
      throw new Error(`Unknown task: ${task}`);
    }
  } finally {
    await db.$disconnect();
  }
}

const DEMO_VENUE = "demo-venue";

/** Approved one-person shifts for a seeded staff member, one per day of `year` (test data only). */
async function createShares(
  db: ReturnType<typeof createPrismaClient>,
  email: string,
  count: number,
  year: number,
): Promise<void> {
  if (!Number.isInteger(count) || count < 1 || count > 366) throw new Error("count must be 1–366");
  if (!Number.isInteger(year) || year < 2000 || year > 2100)
    throw new Error("year must be 2000–2100");
  const member = await db.membership.findFirstOrThrow({
    where: { venueId: DEMO_VENUE, role: "STAFF", user: { email } },
    select: { id: true },
  });
  const manager = await db.membership.findFirstOrThrow({
    where: { venueId: DEMO_VENUE, role: "MANAGER" },
    select: { userId: true },
  });
  for (let i = 0; i < count; i++) {
    const cents = 100 + i;
    await db.shift.create({
      data: {
        venueId: DEMO_VENUE,
        date: new Date(Date.UTC(year, 0, 1 + i)),
        totalCents: cents,
        ruleType: "HOURS_X_POINTS",
        status: "APPROVED",
        createdById: manager.userId,
        approvedById: manager.userId,
        approvedAt: new Date(),
        entries: { create: { membershipId: member.id, hours: 1, points: 1 } },
        shares: { create: { membershipId: member.id, amountCents: cents } },
      },
    });
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
