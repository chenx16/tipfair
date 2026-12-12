import type { Prisma } from "../generated/prisma/client";

/**
 * Locks the venue's row until the transaction ends, so settings writes for one venue run one
 * at a time and each reads the value the previous one wrote (accurate audit "before"). Every
 * venue has a row, so this also covers a pooling rule that does not exist yet.
 * Tagged-template $queryRaw: the id is sent as a parameter, never spliced into the SQL.
 */
export async function lockVenueRow(tx: Prisma.TransactionClient, venueId: string): Promise<void> {
  await tx.$queryRaw`SELECT "id" FROM "Venue" WHERE "id" = ${venueId} FOR UPDATE`;
}
