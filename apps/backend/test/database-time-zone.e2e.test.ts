import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { normalizeEventTitle } from '../src/modules/events/event-rules';
import { FI_UNJU_FACULTY_ID } from '../src/modules/institutions/institutions.constants';
import type { PrismaService } from '../src/prisma/prisma.service';
import { createE2eApp, createUser, type E2eUser } from './support/e2e-app';

const STARTS_AT = new Date('2026-12-01T18:00:00.000Z');

/**
 * Every database session runs in UTC, so the zoneless wall clock the pg adapter
 * sends for a Date is the instant itself, for `timestamptz` and `timestamp`
 * columns alike, and raw SQL agrees with Prisma and with `now()`.
 */
describe('database session time zone (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let author: E2eUser;

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
    author = await createUser(prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  /** A soft-deleted evento, so no listing ever shows it. */
  async function seedDeletedEvent(deletedAt: Date) {
    const title = `Evento zona ${randomUUID().slice(0, 8)}`;
    return prisma.event.create({
      data: {
        authorId: author.id,
        facultyId: FI_UNJU_FACULTY_ID,
        title,
        normalizedTitle: normalizeEventTitle(title),
        description: 'Una descripción de evento con el largo que pide el DTO.',
        category: 'TALK',
        audience: 'UNIVERSITY',
        modality: 'IN_PERSON',
        place: 'Aula 15',
        deletedAt,
        dates: { create: [{ startsAt: STARTS_AT }] },
      },
      select: { id: true, dates: { select: { id: true } } },
    });
  }

  it('runs the session in UTC', async () => {
    const [row] = await prisma.$queryRaw<{ TimeZone: string }[]>`SHOW TimeZone`;
    expect(row.TimeZone).toBe('UTC');
  });

  it('stores a timestamptz written by Prisma as the exact instant', async () => {
    const event = await seedDeletedEvent(new Date());
    const dateId = event.dates[0].id;

    const [row] = await prisma.$queryRaw<{ epoch: number }[]>`
      SELECT extract(epoch FROM starts_at)::float8 AS epoch
      FROM event_dates WHERE id = ${dateId}::uuid
    `;
    expect(row.epoch).toBe(STARTS_AT.getTime() / 1000);

    const read = await prisma.eventDate.findUniqueOrThrow({
      where: { id: dateId },
      select: { startsAt: true },
    });
    expect(read.startsAt).toEqual(STARTS_AT);
  });

  it('compares a timestamp written by Prisma with now() in raw SQL', async () => {
    const event = await seedDeletedEvent(new Date());

    const [row] = await prisma.$queryRaw<{ recent: boolean }[]>`
      SELECT deleted_at BETWEEN now() - interval '1 minute'
        AND now() + interval '1 minute' AS recent
      FROM events WHERE id = ${event.id}::uuid
    `;
    expect(row.recent).toBe(true);
  });
});
