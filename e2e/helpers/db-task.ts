/**
 * Database tasks for signed-in e2e tests, run with tsx (`tsx e2e/helpers/db-task.ts <task> ...`)
 * because Playwright loads specs as CommonJS and the generated Prisma 7 client is ESM-only.
 * Uses DATABASE_URL from the environment: a local or CI test database, never Neon. It refuses
 * any other host before connecting (S1-7 security review Low #5, #74 review Low 1).
 *
 *   create-user <email> <name>   creates a user who has never signed in
 *   create-session <email>       adds a 1-hour Auth.js database session; prints its token
 *   create-shares <email> <count> <year> <baseCents>
 *                                adds <count> APPROVED one-person shifts at the seeded Demo Café,
 *                                one per day from Jan 1 of <year>, each giving that staff member
 *                                a share of baseCents + i cents (#74 paging tests)
 *   add-member <venueId> <email> <name> <role> <jobRole|->
 *                                adds a membership (OWNER/MANAGER/STAFF, job role by name or "-"),
 *                                creating the user first if needed (#78 workflow tests)
 */
import { randomBytes } from "node:crypto";
import { createPrismaClient } from "../../src/server/db";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** Throws unless DATABASE_URL points at a database on this machine (local or the CI service). */
function assertLocalDatabase(url: string | undefined): void {
  let host = "";
  try {
    host = new URL(url ?? "").hostname;
  } catch {
    // Not a URL: refused below, without echoing it (it may hold a password).
  }
  if (!LOCAL_HOSTS.has(host)) {
    throw new Error(
      `db-task only runs against a local test database (localhost); DATABASE_URL host is ${JSON.stringify(host)}`,
    );
  }
}

async function main(): Promise<void> {
  assertLocalDatabase(process.env.DATABASE_URL);
  const [task, email, name, extra, more] = process.argv.slice(2);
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
    } else if (task === "add-member") {
      const [venueId, memberEmail, memberName, role, jobRole] = process.argv.slice(3);
      await addMember(db, venueId, memberEmail, memberName, role, jobRole);
    } else if (task === "create-shares") {
      await createShares(db, email, Number(name), Number(extra), Number(more));
    } else {
      throw new Error(`Unknown task: ${task}`);
    }
  } finally {
    await db.$disconnect();
  }
}

const ROLES = ["OWNER", "MANAGER", "STAFF"] as const;

/** A membership for a test user in a test venue; the job role is looked up by name in that venue. */
async function addMember(
  db: ReturnType<typeof createPrismaClient>,
  venueId: string,
  email: string,
  name: string,
  role: string,
  jobRole: string,
): Promise<void> {
  const parsedRole = ROLES.find((value) => value === role);
  if (!venueId || !email || !name || !parsedRole) {
    throw new Error("usage: add-member <venueId> <email> <name> <OWNER|MANAGER|STAFF> <jobRole|->");
  }
  if (parsedRole !== "STAFF" && jobRole && jobRole !== "-") {
    throw new Error("add-member: only STAFF get a job role; pass - for OWNER or MANAGER");
  }
  const staffRole =
    jobRole && jobRole !== "-"
      ? await db.staffRole.findFirstOrThrow({
          where: { venueId, name: jobRole },
          select: { id: true },
        })
      : null;
  const user = await db.user.upsert({
    where: { email },
    create: { email, name },
    update: {},
    select: { id: true },
  });
  await db.membership.create({
    data: { userId: user.id, venueId, role: parsedRole, staffRoleId: staffRole?.id ?? null },
  });
}

const DEMO_VENUE = "demo-venue";

/** Approved one-person shifts for a seeded staff member, one per day of `year` (test data only). */
async function createShares(
  db: ReturnType<typeof createPrismaClient>,
  email: string,
  count: number,
  year: number,
  baseCents: number,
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
    const cents = baseCents + i;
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
