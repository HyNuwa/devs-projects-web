import type { Prisma } from '../../generated/prisma';

/** Collection membership and bookmark writes share one owner-scoped order. */
export async function lockSavedOwner(
  tx: Prisma.TransactionClient,
  userId: string,
) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`saved-materials:${userId}`}, 0))`;
}
