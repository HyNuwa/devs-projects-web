import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { PrismaService } from '../src/prisma/prisma.service';
import { eventFixtures, type SeededEvent } from './fixtures/events';
import {
  bearer,
  createE2eApp,
  createUser,
  type E2eUser,
} from './support/e2e-app';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR_MS);
const inDays = (days: number) => new Date(Date.now() + days * DAY_MS);
const shift = (instant: Date, ms: number) => new Date(instant.getTime() + ms);
const iso = (date: Date) => date.toISOString();

const fecha = ({ id, startsAt, endsAt }: SeededEvent['dates'][number]) => ({
  id,
  startsAt: iso(startsAt),
  endsAt: endsAt ? iso(endsAt) : null,
});

/**
 * `GET /events/:id/edit`: what the author's edit form starts from (openspec
 * events/publishing «Editing an evento»). Only the author reads it.
 */
describe('GET /events/:id/edit (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let fx: Awaited<ReturnType<typeof eventFixtures>>;

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
    fx = await eventFixtures(prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  function get(id: string, viewer?: E2eUser) {
    const call = request(app.getHttpServer()).get(`/api/v1/events/${id}/edit`);
    return viewer ? call.set('Authorization', bearer(app, viewer)) : call;
  }

  it('answers the author every editable field, the started fechas included, and the flyers by position', async () => {
    const faculty = await fx.newFaculty();
    const started = hoursAgo(1);
    const later = inDays(9);
    const event = await fx.seedEvent(faculty, {
      category: 'WORKSHOP',
      audience: 'FACULTY',
      modality: 'HYBRID',
      place: 'Aula Magna',
      onlineUrl: 'https://meet.example.com/taller',
      registrationUrl: 'https://forms.example.com/taller',
      capacity: 40,
      priceNote: 'Bono contribución de $500',
      interestCount: 12,
      dates: [
        { startsAt: later },
        { startsAt: started, endsAt: shift(started, 2 * HOUR_MS) },
      ],
      images: [`/uploads/events/flyer-a.webp`, `/uploads/events/flyer-b.webp`],
    });
    const [startedFecha, laterFecha] = event.dates;

    const response = await get(event.id, fx.author);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: event.id,
      title: event.title,
      description: 'Una descripción de evento con el largo que pide el DTO.',
      category: 'WORKSHOP',
      facultyId: faculty.id,
      audience: 'FACULTY',
      modality: 'HYBRID',
      place: 'Aula Magna',
      onlineUrl: 'https://meet.example.com/taller',
      registrationUrl: 'https://forms.example.com/taller',
      capacity: 40,
      isFree: false,
      priceNote: 'Bono contribución de $500',
      dates: [fecha(startedFecha), fecha(laterFecha)],
      images: [
        { position: 0, path: '/uploads/events/flyer-a.webp' },
        { position: 1, path: '/uploads/events/flyer-b.webp' },
      ],
      status: 'PUBLISHED',
      reviewReason: null,
    });
  });

  it('answers the optional fields as null and no flyers as an empty list', async () => {
    const event = await fx.seedEvent(await fx.newFaculty(), { isFree: true });

    const response = await get(event.id, fx.author);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      onlineUrl: null,
      registrationUrl: null,
      capacity: null,
      isFree: true,
      priceNote: null,
      images: [],
    });
  });

  it.each([
    ['PENDING_REVIEW', 'URL_SHORTENER'],
    ['REMOVED', null],
    ['REJECTED', 'URL_SHORTENER'],
  ] as const)(
    'answers a %s evento with its status, so the page can tell what applies',
    async (status, reviewReason) => {
      const event = await fx.seedEvent(await fx.newFaculty(), {
        status,
        reviewReason,
      });

      const response = await get(event.id, fx.author);

      expect(response.status).toBe(200);
      expect([
        response.body.id,
        response.body.status,
        response.body.reviewReason,
      ]).toEqual([event.id, status, reviewReason]);
    },
  );

  it.each([
    ['another account', 'USER'],
    ['a moderator', 'MODERATOR'],
  ] as const)(
    '«Someone else tries to edit»: %s is refused as the edit is',
    async (_case, role) => {
      const event = await fx.seedEvent(await fx.newFaculty());

      const response = await get(event.id, await createUser(prisma, role));

      expect(response.status).toBe(403);
      expect(response.body.message).toBe(
        'Solo el autor puede editar este evento',
      );
    },
  );

  it('asks to sign in', async () => {
    const event = await fx.seedEvent(await fx.newFaculty());

    expect((await get(event.id)).status).toBe(401);
  });

  it('answers 404 for a deleted or unknown evento, and 400 for a malformed id', async () => {
    const event = await fx.seedEvent(await fx.newFaculty(), {
      deletedAt: hoursAgo(1),
    });

    const deleted = await get(event.id, fx.author);
    expect(deleted.status).toBe(404);
    expect(deleted.body.message).toBe('Evento no encontrado');
    expect((await get(randomUUID(), fx.author)).status).toBe(404);
    expect((await get('not-a-uuid', fx.author)).status).toBe(400);
  });

  it('reading it writes nothing', async () => {
    const event = await fx.seedEvent(await fx.newFaculty(), {
      interestCount: 3,
    });
    const snapshot = () =>
      prisma.event.findUniqueOrThrow({
        where: { id: event.id },
        select: {
          updatedAt: true,
          interestCount: true,
          status: true,
          _count: { select: { dates: true, images: true } },
        },
      });
    const before = await snapshot();

    await get(event.id, fx.author).expect(200);
    await get(event.id, await createUser(prisma)).expect(403);

    expect(await snapshot()).toEqual(before);
  });
});
