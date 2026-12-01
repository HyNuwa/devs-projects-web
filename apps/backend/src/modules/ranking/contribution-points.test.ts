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
  const tx = { pointTransaction: { findFirst: vi.fn() } };
  return {
    ledger,
    points,
    tx: tx as unknown as Prisma.TransactionClient,
    priorAward: tx.pointTransaction.findFirst,
  };
}

describe('ContributionPoints', () => {
  it('awards event publication, reverses both movements and restores prior popularity', async () => {
    const { ledger, points, tx, priorAward } = setup();
    const event = { type: 'EVENT', id: 'event-1', isAnonymous: false } as const;

    await points.published(tx, { ...event, authorId: 'user-1' });
    await points.withdrawn(tx, event);

    expect(ledger.award).toHaveBeenCalledTimes(1);
    expect(ledger.award).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        reason: 'EVENT_PUBLISHED',
        referenceId: event.id,
        amount: 5,
      }),
    );
    expect(ledger.revert.mock.calls).toEqual([
      [tx, { reason: 'EVENT_PUBLISHED', referenceId: event.id }],
      [tx, { reason: 'EVENT_POPULAR', referenceId: event.id }],
    ]);
    expect(ledger.revertMatching).not.toHaveBeenCalled();
    priorAward.mockResolvedValue({ id: 'award-1' });
    await points.published(
      tx,
      { ...event, authorId: 'user-1' },
      { appeal: true },
    );
    expect(ledger.award).toHaveBeenLastCalledWith(
      tx,
      expect.objectContaining({
        reason: 'EVENT_POPULAR',
        referenceId: event.id,
        amount: 5,
        appeal: true,
      }),
    );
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
