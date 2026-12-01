import type { Prisma } from '../../generated/prisma';
import { HIDDEN_REVIEW_WINDOW_DAYS } from '../moderation/visibility';

export function classifiedPublicWhere(
  now = new Date(),
): Prisma.ClassifiedNoticeWhereInput {
  return {
    deletedAt: null,
    availability: 'ACTIVE',
    expiresAt: { gt: now },
    OR: [
      { status: 'PUBLISHED' },
      {
        status: 'HIDDEN',
        hiddenAt: {
          lt: new Date(now.getTime() - HIDDEN_REVIEW_WINDOW_DAYS * 86_400_000),
        },
      },
    ],
  };
}
