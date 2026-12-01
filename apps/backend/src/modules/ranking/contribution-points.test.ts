import { describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../generated/prisma';
import { ContributionPoints } from './contribution-points';
import type { HelpfulPoints } from './helpful-points';
import type { PioneerBonus } from './pioneer-bonus';
import type { PointLedger } from './point-ledger';

function setup() {
  const ledger = {
    award: vi.fn(),
    revert: vi.fn(),
    revertMatching: vi.fn(),
  };
  const points = new ContributionPoints(
    ledger as unknown as PointLedger,
    { revoke: vi.fn() } as unknown as PioneerBonus,
    { marked: vi.fn() } as unknown as HelpfulPoints,
  );
  const tx = {} as Prisma.TransactionClient;
  return { ledger, points, tx };
}

describe('ContributionPoints', () => {
  it('moves no points when an evento is published or withdrawn', async () => {
    const { ledger, points, tx } = setup();
    const event = { type: 'EVENT', id: 'event-1', isAnonymous: false } as const;

    await points.published(tx, { ...event, authorId: 'user-1' });
    await points.withdrawn(tx, event);

    expect(ledger.award).not.toHaveBeenCalled();
    expect(ledger.revert).not.toHaveBeenCalled();
    expect(ledger.revertMatching).not.toHaveBeenCalled();
  });

  it('still awards a reseña its 5 points', async () => {
    const { ledger, points, tx } = setup();

    await points.published(tx, {
      type: 'COURSE_REVIEW',
      id: 'review-1',
      authorId: 'user-1',
      isAnonymous: false,
    });

    expect(ledger.award).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        userId: 'user-1',
        reason: 'COURSE_REVIEWED',
        referenceId: 'review-1',
        amount: 5,
      }),
    );
  });
});
