import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { normalizeEventTitle } from '../src/modules/events/event-rules';
import { FI_UNJU_FACULTY_ID } from '../src/modules/institutions/institutions.constants';
import { PrismaService } from '../src/prisma/prisma.service';
import { createUser } from './support/e2e-app';
import { e2eDatabaseUrl } from './support/e2e-database';

const STARTS_AT = new Date('2026-12-01T18:00:00.000Z');

/** The e2e database URL asking for a non-UTC session through `options`. */
function urlWithZoneOption() {
  const url = new URL(e2eDatabaseUrl());
  url.searchParams.set('options', '-c TimeZone=America/Argentina/Jujuy');
  return url.toString();
}

/**
 * A `DATABASE_URL` can carry its own `options` startup parameter, which pg lets
 * win over the config object, so the session still has to end up in UTC.
 */
describe('database session with a time zone in the URL (e2e)', () => {
  const originalUrl = process.env.DATABASE_URL;
  let prisma: PrismaService;

  beforeAll(async () => {
    process.env.DATABASE_URL = urlWithZoneOption();
    prisma = new PrismaService();
    await prisma.onModuleInit();
  });

  afterAll(async () => {
    await prisma?.onModuleDestroy();
    process.env.DATABASE_URL = originalUrl;
  });

  it('runs every pooled session in UTC, across several connections', async () => {
    const rows = await Promise.all(
      Array.from({ length: 4 }, () =>
        prisma.$queryRaw<{ zone: string; pid: number }[]>`
          SELECT current_setting('TimeZone') AS zone, pg_backend_pid() AS pid
          FROM pg_sleep(0.2)
        `.then(([row]) => row),
      ),
    );
    expect(new Set(rows.map((row) => row.pid)).size).toBeGreaterThan(1);
    expect(rows.map((row) => row.zone)).toEqual(Array(4).fill('UTC'));

    for (let i = 0; i < 3; i++) {
      const [row] = await prisma.$queryRaw<
        { TimeZone: string }[]
      >`SHOW TimeZone`;
      expect(row.TimeZone).toBe('UTC');
    }
  });

  it('stores a timestamptz written by Prisma as the exact instant', async () => {
    const author = await createUser(prisma);
    const title = `Evento sesión ${randomUUID().slice(0, 8)}`;
    const event = await prisma.event.create({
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
        deletedAt: new Date(),
        dates: { create: [{ startsAt: STARTS_AT }] },
      },
      select: { dates: { select: { id: true } } },
    });

    const [row] = await prisma.$queryRaw<{ epoch: number }[]>`
      SELECT extract(epoch FROM starts_at)::float8 AS epoch
      FROM event_dates WHERE id = ${event.dates[0].id}::uuid
    `;
    expect(row.epoch).toBe(STARTS_AT.getTime() / 1000);
  });
});
