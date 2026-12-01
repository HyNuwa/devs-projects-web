import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { Prisma } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { isPubliclyVisible } from '../moderation/visibility';
import {
  ContributionPoints,
  EVENT_POPULAR_THRESHOLD,
} from '../ranking/contribution-points';
import { isUpcomingFecha } from './event-rules';

/**
 * Me interesa and Guardar (openspec events/interest), on public eventos only.
 * Every call is idempotent, and `interest_count` moves in the same transaction
 * as the row, by the number of rows actually inserted or deleted, so it always
 * equals the evento's `event_interests`. No answer says who marked or saved.
 */
@Injectable()
export class EventMarksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly points: ContributionPoints,
  ) {}

  async mark(userId: string, eventId: string, now = new Date()) {
    const interestCount = await this.prisma.$transaction(async (tx) => {
      await this.lockEvent(tx, eventId);
      const event = await this.publicEvent(eventId, now, tx);
      if (event.authorId === userId) {
        throw new ForbiddenException({
          code: 'OWN_EVENT',
          message: 'No podés marcar «Me interesa» en tu propio evento',
        });
      }
      if (!event.dates.some((fecha) => isUpcomingFecha(fecha, now))) {
        throw new ConflictException({
          code: 'EVENT_PAST',
          message: 'Este evento ya pasó',
        });
      }
      // The primary key guards duplicates: a repeated mark inserts nothing.
      const { count } = await tx.eventInterest.createMany({
        data: [{ eventId, userId }],
        skipDuplicates: true,
      });
      const total = await this.moveCount(tx, eventId, count);
      if (
        count &&
        total === EVENT_POPULAR_THRESHOLD &&
        event.status === 'PUBLISHED'
      ) {
        await this.points.eventPopular(tx, event.authorId, eventId);
      }
      return total;
    });
    return { interested: true, interestCount };
  }

  /** Allowed on a past evento; on the author's own evento there is nothing to delete. */
  async unmark(userId: string, eventId: string, now = new Date()) {
    const interestCount = await this.prisma.$transaction(async (tx) => {
      await this.lockEvent(tx, eventId);
      await this.publicEvent(eventId, now, tx);
      const { count } = await tx.eventInterest.deleteMany({
        where: { eventId, userId },
      });
      return this.moveCount(tx, eventId, -count);
    });
    return { interested: false, interestCount };
  }

  /** A private bookmark: the author may save their own evento, and the count never moves. */
  async save(userId: string, eventId: string, now = new Date()) {
    await this.publicEvent(eventId, now);
    await this.prisma.eventSave.createMany({
      data: [{ eventId, userId }],
      skipDuplicates: true,
    });
    return { saved: true };
  }

  async unsave(userId: string, eventId: string, now = new Date()) {
    await this.publicEvent(eventId, now);
    await this.prisma.eventSave.deleteMany({ where: { eventId, userId } });
    return { saved: false };
  }

  /**
   * Adds `delta` in place, never read-modify-write. Raw SQL, because Prisma's
   * `@updatedAt` would date a mark as a change of the evento in Mis envíos.
   */
  private async moveCount(
    tx: Prisma.TransactionClient,
    eventId: string,
    delta: number,
  ) {
    if (delta !== 0) {
      await tx.$executeRaw`UPDATE events SET interest_count = interest_count + ${delta}::int WHERE id = ${eventId}::uuid`;
    }
    const { interestCount } = await tx.event.findUniqueOrThrow({
      where: { id: eventId },
      select: { interestCount: true },
    });
    return interestCount;
  }

  /** The ficha's rule: anything but a public, undeleted evento is not found. */
  private async publicEvent(
    id: string,
    now: Date,
    tx: Prisma.TransactionClient = this.prisma,
  ) {
    const event = await tx.event.findFirst({
      where: { id, deletedAt: null },
      select: {
        authorId: true,
        status: true,
        hiddenAt: true,
        dates: { select: { startsAt: true, endsAt: true } },
      },
    });
    if (
      !event ||
      !isPubliclyVisible(
        { publicationStatus: event.status, hiddenAt: event.hiddenAt },
        now,
      )
    ) {
      throw new NotFoundException('Evento no encontrado');
    }
    return event;
  }

  private async lockEvent(tx: Prisma.TransactionClient, id: string) {
    await tx.$queryRaw`SELECT id FROM events WHERE id = ${id}::uuid FOR UPDATE`;
  }
}
