import { Injectable } from '@nestjs/common';

import type {
  ModerationTargetType,
  PointReason,
  Prisma,
} from '../../generated/prisma';
import { HelpfulPoints } from './helpful-points';
import { PioneerBonus } from './pioneer-bonus';
import { PointLedger } from './point-ledger';

type Tx = Prisma.TransactionClient;

export const EVENT_POPULAR_THRESHOLD = 20;

/** What each contribution earns when published (README_PUNTOS_E_INSIGNIAS §3.1). */
export const CONTRIBUTION_POINTS: Partial<
  Record<ModerationTargetType, { amount: number; reason: PointReason }>
> = {
  MATERIAL: { amount: 10, reason: 'MATERIAL_PUBLISHED' },
  COURSE_REVIEW: { amount: 5, reason: 'COURSE_REVIEWED' },
  EXAM_EXPERIENCE: { amount: 5, reason: 'EXAM_EXPERIENCE_SHARED' },
  EVENT: { amount: 5, reason: 'EVENT_PUBLISHED' },
};

export type Contribution = {
  type: ModerationTargetType;
  id: string;
  authorId: string;
  /** Anonymous reseñas and experiencias never earn or lose points. */
  isAnonymous: boolean;
};

/**
 * The points a contribution earns by being `Publicado`, for every path that
 * publishes, retires or restores one: upload, approval, retiro, restoration,
 * appeal, author deletion.
 */
@Injectable()
export class ContributionPoints {
  constructor(
    private readonly ledger: PointLedger,
    private readonly pioneer: PioneerBonus,
    private readonly helpful: HelpfulPoints,
  ) {}

  /** The contribution became `Publicado`; `appeal` awards even during a sanción. */
  async published(
    tx: Tx,
    contribution: Contribution,
    options: { appeal?: boolean; replayAt?: Date } = {},
  ) {
    const points = CONTRIBUTION_POINTS[contribution.type];
    if (contribution.isAnonymous || !points) return;
    const { amount, reason } = points;
    await this.ledger.award(tx, {
      userId: contribution.authorId,
      reason,
      referenceId: contribution.id,
      amount,
      appeal: options.appeal,
      replayAt: options.replayAt,
    });
    if (contribution.type === 'MATERIAL') {
      // Its «Me sirvió» count again, oldest first, within the caps; the last
      // one also evaluates the pioneer bonus.
      const marks = await tx.materialHelpfulness.findMany({
        where: { materialId: contribution.id },
        orderBy: { createdAt: 'asc' },
        select: { userId: true, createdAt: true },
      });
      for (const mark of marks) {
        await this.helpful.marked(
          tx,
          { materialId: contribution.id, giverId: mark.userId },
          options.replayAt
            ? { replayAt: mark.createdAt }
            : { appeal: options.appeal },
        );
      }
    }
    if (contribution.type === 'EVENT') {
      const priorPopularity = await tx.pointTransaction.findFirst({
        where: {
          reason: 'EVENT_POPULAR',
          referenceId: contribution.id,
          amount: { gt: 0 },
        },
        select: { id: true },
      });
      if (priorPopularity) {
        await this.eventPopular(
          tx,
          contribution.authorId,
          contribution.id,
          options,
        );
      }
    }
  }

  async eventPopular(
    tx: Tx,
    authorId: string,
    eventId: string,
    options: { appeal?: boolean } = {},
  ) {
    await this.ledger.award(tx, {
      userId: authorId,
      reason: 'EVENT_POPULAR',
      referenceId: eventId,
      amount: 5,
      appeal: options.appeal,
    });
  }

  /** The contribution stopped being `Publicado`: retired or deleted by its author. */
  async withdrawn(tx: Tx, contribution: Omit<Contribution, 'authorId'>) {
    const points = CONTRIBUTION_POINTS[contribution.type];
    if (contribution.isAnonymous || !points) return;
    await this.ledger.revert(tx, {
      reason: points.reason,
      referenceId: contribution.id,
    });
    if (contribution.type === 'EVENT') {
      await this.ledger.revert(tx, {
        reason: 'EVENT_POPULAR',
        referenceId: contribution.id,
      });
    }
    if (contribution.type === 'MATERIAL') {
      await this.ledger.revertMatching(tx, {
        reason: 'HELPFUL_RECEIVED',
        referencePrefix: `${contribution.id}:`,
      });
      const material = await tx.material.findUnique({
        where: { id: contribution.id },
        select: {
          id: true,
          authorId: true,
          subjectId: true,
          resourceType: true,
        },
      });
      // A retired pioneer keeps its place, so the bonus never passes on.
      if (material) await this.pioneer.revoke(tx, material);
    }
  }
}
