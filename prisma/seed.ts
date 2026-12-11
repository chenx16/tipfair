/**
 * Seeds the demo venue. Run with `npx prisma db seed`.
 * Upserts everything, so running it again changes nothing.
 */
import "dotenv/config";
import { createPrismaClient } from "../src/server/db";
import type { PrismaClient } from "../src/server/generated/prisma/client";
import { buildDemoSeed, type DemoPerson } from "../src/server/seed/demo-seed";

/** Fixed id so the demo venue can be upserted (venue names are not unique). */
const DEMO_VENUE_ID = "demo-venue";

async function seed(db: PrismaClient): Promise<void> {
  const data = buildDemoSeed();

  const venue = await db.venue.upsert({
    where: { id: DEMO_VENUE_ID },
    update: { name: data.venue.name },
    create: { id: DEMO_VENUE_ID, name: data.venue.name },
  });

  await db.poolingRule.upsert({
    where: { venueId: venue.id },
    update: { type: data.poolingRuleType },
    create: { venueId: venue.id, type: data.poolingRuleType },
  });

  const staffRoleIds = new Map<string, string>();
  for (const role of data.staffRoles) {
    const saved = await db.staffRole.upsert({
      where: { venueId_name: { venueId: venue.id, name: role.name } },
      update: { points: role.points },
      create: { venueId: venue.id, name: role.name, points: role.points },
    });
    staffRoleIds.set(role.name, saved.id);
  }

  for (const person of data.people) {
    await seedPerson(db, venue.id, person, staffRoleIds);
  }

  console.log(
    `Seeded "${venue.name}": ${data.people.length} members, ${data.staffRoles.length} staff roles`,
  );
}

async function seedPerson(
  db: PrismaClient,
  venueId: string,
  person: DemoPerson,
  staffRoleIds: Map<string, string>,
): Promise<void> {
  const user = await db.user.upsert({
    where: { email: person.email },
    update: { name: person.name },
    create: { email: person.email, name: person.name },
  });

  const staffRoleId = person.staffRole ? staffRoleIds.get(person.staffRole) : null;
  await db.membership.upsert({
    where: { userId_venueId: { userId: user.id, venueId } },
    update: { role: person.role, staffRoleId },
    create: { userId: user.id, venueId, role: person.role, staffRoleId },
  });
}

async function main(): Promise<void> {
  const db = createPrismaClient();
  try {
    await seed(db);
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
