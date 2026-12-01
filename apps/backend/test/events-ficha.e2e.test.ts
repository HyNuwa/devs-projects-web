import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { HIDDEN_REVIEW_WINDOW_DAYS } from '../src/modules/moderation/visibility';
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

type FichaDate = { id: string; startsAt: string; endsAt: string | null };
type Ficha = {
  id: string;
  selectedDate: FichaDate | null;
  otherDates: FichaDate[];
  isPast: boolean;
  lastDate: FichaDate | null;
  viewer: { isAuthor: boolean; interested: boolean; saved: boolean } | null;
  status?: string;
  reviewReason?: string | null;
  [field: string]: unknown;
};

/** A seeded fecha as the ficha answers it. */
const fecha = ({
  id,
  startsAt,
  endsAt,
}: SeededEvent['dates'][number]): FichaDate => ({
  id,
  startsAt: iso(startsAt),
  endsAt: endsAt ? iso(endsAt) : null,
});

/** `GET /events/:id` (openspec events/discovery «Ficha of an evento»). */
describe('GET /events/:id (e2e)', () => {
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

  function get(
    id: string,
    params: Record<string, string> = {},
    viewer?: E2eUser,
  ) {
    const query = new URLSearchParams(params).toString();
    const call = request(app.getHttpServer()).get(
      `/api/v1/events/${id}${query ? `?${query}` : ''}`,
    );
    return viewer ? call.set('Authorization', bearer(app, viewer)) : call;
  }

  async function ficha(
    id: string,
    params: Record<string, string> = {},
    viewer?: E2eUser,
  ) {
    const response = await get(id, params, viewer);
    expect(response.status).toBe(200);
    return response.body as Ficha;
  }

  it('answers every field of a public evento, the flyers by position, and never the author’s email', async () => {
    const faculty = await fx.newFaculty();
    const startsAt = inDays(3);
    const endsAt = shift(startsAt, 2 * HOUR_MS);
    const event = await fx.seedEvent(faculty, {
      category: 'WORKSHOP',
      modality: 'HYBRID',
      place: 'Aula Magna',
      onlineUrl: 'https://meet.example.com/taller',
      registrationUrl: 'https://forms.example.com/taller',
      capacity: 40,
      priceNote: 'Bono contribución de $500',
      interestCount: 12,
      dates: [{ startsAt: inDays(10) }, { startsAt, endsAt }],
    });
    const path = (position: number) =>
      `/uploads/events/${event.id}/${position}.webp`;
    // Written out of order, so the order can only come from the position.
    for (const position of [2, 0, 1]) {
      await prisma.eventImage.create({
        data: { eventId: event.id, position, path: path(position) },
      });
    }
    const author = await prisma.user.findUniqueOrThrow({
      where: { id: fx.author.id },
      select: { id: true, username: true, displayName: true, avatarUrl: true },
    });
    const [next, later] = event.dates;
    const { university } = await prisma.faculty.findUniqueOrThrow({
      where: { id: faculty.id },
      select: { university: { select: { name: true } } },
    });

    const response = await get(event.id);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: event.id,
      title: event.title,
      category: 'WORKSHOP',
      isFree: false,
      priceNote: 'Bono contribución de $500',
      faculty: { ...faculty, universityName: university.name },
      description: 'Una descripción de evento con el largo que pide el DTO.',
      organizer: author,
      modality: 'HYBRID',
      place: 'Aula Magna',
      onlineUrl: 'https://meet.example.com/taller',
      registrationUrl: 'https://forms.example.com/taller',
      capacity: 40,
      interestCount: 12,
      images: [0, 1, 2].map((position) => ({ position, path: path(position) })),
      selectedDate: fecha(next),
      otherDates: [fecha(later)],
      isPast: false,
      lastDate: null,
      viewer: null,
    });
    expect(JSON.stringify(response.body)).not.toContain(fx.author.email);
  });

  it('«Ficha of a community evento»: «Quién organiza» is the author’s public name and handle', async () => {
    const username = `max_${randomUUID().slice(0, 8)}`;
    const max = await createUser(prisma, 'USER', {
      username,
      displayName: 'Max',
      avatarUrl: '/uploads/avatars/max.webp',
    });
    const event = await fx.seedEvent(await fx.newFaculty(), {
      authorId: max.id,
    });

    expect((await ficha(event.id)).organizer).toEqual({
      id: max.id,
      username,
      displayName: 'Max',
      avatarUrl: '/uploads/avatars/max.webp',
    });
  });

  it('«Ficha opened from the second fecha»: it is «Esta fecha», and the other upcoming ones are «Otras fechas» by start', async () => {
    const event = await fx.seedEvent(await fx.newFaculty(), {
      dates: [
        { startsAt: inDays(72) },
        { startsAt: inDays(16) },
        { startsAt: inDays(44) },
      ],
    });
    const [first, second, third] = event.dates;

    const fromSecond = await ficha(event.id, { date: second.id });

    expect(fromSecond.selectedDate).toEqual(fecha(second));
    expect(fromSecond.otherDates).toEqual([fecha(first), fecha(third)]);
    expect(fromSecond.isPast).toBe(false);

    const withoutDate = await ficha(event.id);

    expect(withoutDate.selectedDate).toEqual(fecha(first));
    expect(withoutDate.otherDates).toEqual([fecha(second), fecha(third)]);
  });

  it('a past fecha, a fecha of another evento or an unknown one falls back to the next upcoming fecha', async () => {
    const faculty = await fx.newFaculty();
    const lastWeek = inDays(-7);
    const event = await fx.seedEvent(faculty, {
      dates: [
        { startsAt: lastWeek, endsAt: shift(lastWeek, 2 * HOUR_MS) },
        { startsAt: inDays(12) },
        { startsAt: inDays(5) },
      ],
    });
    const [past, next, later] = event.dates;
    const other = await fx.seedEvent(faculty);

    for (const date of [past.id, other.dates[0].id, randomUUID()]) {
      const body = await ficha(event.id, { date });
      expect([body.selectedDate, body.otherDates], date).toEqual([
        fecha(next),
        [fecha(later)],
      ]);
    }
  });

  it('«Past evento from a shared link»: it still loads, says «Ya pasó» and keeps its latest fecha', async () => {
    const twoWeeksAgo = inDays(-14);
    const lastWeek = inDays(-7);
    const event = await fx.seedEvent(await fx.newFaculty(), {
      registrationUrl: 'https://forms.example.com/pasado',
      dates: [
        { startsAt: lastWeek, endsAt: shift(lastWeek, 2 * HOUR_MS) },
        { startsAt: twoWeeksAgo, endsAt: shift(twoWeeksAgo, 2 * HOUR_MS) },
      ],
    });
    const [, latest] = event.dates;

    const paramSets: Record<string, string>[] = [{}, { date: latest.id }];
    for (const params of paramSets) {
      const body = await ficha(event.id, params);
      expect({
        selectedDate: body.selectedDate,
        otherDates: body.otherDates,
        isPast: body.isPast,
        lastDate: body.lastDate,
      }).toEqual({
        selectedDate: null,
        otherDates: [],
        isPast: true,
        lastDate: fecha(latest),
      });
    }
  });

  it('a fecha without an end is upcoming until 3 hours after its start', async () => {
    const faculty = await fx.newFaculty();
    const twoHoursAgo = await fx.seedEvent(faculty, {
      dates: [{ startsAt: hoursAgo(2) }],
    });
    const fourHoursAgo = await fx.seedEvent(faculty, {
      dates: [{ startsAt: hoursAgo(4) }],
    });

    const open = await ficha(twoHoursAgo.id);
    expect([open.selectedDate, open.isPast, open.lastDate]).toEqual([
      fecha(twoHoursAgo.dates[0]),
      false,
      null,
    ]);

    const over = await ficha(fourHoursAgo.id);
    expect([over.selectedDate, over.isPast, over.lastDate]).toEqual([
      null,
      true,
      fecha(fourHoursAgo.dates[0]),
    ]);
  });

  it('«No registration link»: the optional fields answer null, and no flyers an empty list', async () => {
    const event = await fx.seedEvent(await fx.newFaculty(), { isFree: true });

    expect(await ficha(event.id)).toMatchObject({
      isFree: true,
      priceNote: null,
      onlineUrl: null,
      registrationUrl: null,
      capacity: null,
      images: [],
    });
  });

  it('`viewer` holds the visitor’s own marks, and only the author gets the status', async () => {
    const event = await fx.seedEvent(await fx.newFaculty());
    const student = await createUser(prisma);

    expect((await ficha(event.id)).viewer).toBeNull();

    const before = await ficha(event.id, {}, student);
    expect(before.viewer).toEqual({
      isAuthor: false,
      interested: false,
      saved: false,
    });
    expect(before).not.toHaveProperty('status');
    expect(before).not.toHaveProperty('reviewReason');

    await fx.markInterest(student.id, event);
    await fx.saveAll(student.id, [event]);

    expect((await ficha(event.id, {}, student)).viewer).toEqual({
      isAuthor: false,
      interested: true,
      saved: true,
    });

    const own = await ficha(event.id, {}, fx.author);
    expect([own.viewer, own.status, own.reviewReason]).toEqual([
      { isAuthor: true, interested: false, saved: false },
      'PUBLISHED',
      null,
    ]);
  });

  it('«Evento in revisión previa»: not found to everyone but its author, moderators and admins included', async () => {
    const faculty = await fx.newFaculty();
    const event = await fx.seedEvent(faculty, {
      status: 'PENDING_REVIEW',
      reviewReason: 'URL_SHORTENER',
    });
    const student = await createUser(prisma);
    const moderator = await createUser(
      prisma,
      'MODERATOR',
      {},
      { faculties: [faculty.id] },
    );
    const admin = await createUser(prisma, 'ADMIN');

    expect((await get(event.id)).status).toBe(404);
    for (const viewer of [student, moderator, admin]) {
      expect((await get(event.id, {}, viewer)).status, viewer.role).toBe(404);
    }

    const own = await ficha(event.id, {}, fx.author);
    expect([
      own.id,
      own.status,
      own.reviewReason,
      own.viewer?.isAuthor,
    ]).toEqual([event.id, 'PENDING_REVIEW', 'URL_SHORTENER', true]);
  });

  it('rejected, removed and recently hidden eventos too; hidden ones nobody reviewed in 7 days are public again', async () => {
    const faculty = await fx.newFaculty();
    const student = await createUser(prisma);
    const notPublic = [
      await fx.seedEvent(faculty, { status: 'REJECTED' }),
      await fx.seedEvent(faculty, { status: 'REMOVED' }),
      await fx.seedEvent(faculty, { status: 'HIDDEN', hiddenAt: hoursAgo(1) }),
    ];

    for (const event of notPublic) {
      expect((await get(event.id)).status).toBe(404);
      expect((await get(event.id, {}, student)).status).toBe(404);
      expect((await ficha(event.id, {}, fx.author)).id).toBe(event.id);
    }

    const overdueHidden = await fx.seedEvent(faculty, {
      status: 'HIDDEN',
      hiddenAt: inDays(-(HIDDEN_REVIEW_WINDOW_DAYS + 1)),
    });
    const body = await ficha(overdueHidden.id, {}, student);
    expect(body.id).toBe(overdueHidden.id);
    expect(body).not.toHaveProperty('status');
  });

  it('a deleted evento is not found, not even to its author', async () => {
    const event = await fx.seedEvent(await fx.newFaculty());
    await ficha(event.id, {}, fx.author);

    await prisma.event.update({
      where: { id: event.id },
      data: { deletedAt: new Date() },
    });

    expect((await get(event.id)).status).toBe(404);
    expect((await get(event.id, {}, fx.author)).status).toBe(404);
  });

  it('answers 400 for a malformed id and 404 for an unknown id', async () => {
    expect((await get('not-a-uuid')).status).toBe(400);
    expect((await get(randomUUID())).status).toBe(404);
  });

  it('«Truncated fecha link»: a malformed fecha opens the ficha with the next upcoming fecha', async () => {
    const event = await fx.seedEvent(await fx.newFaculty(), {
      dates: [{ startsAt: inDays(12) }, { startsAt: inDays(5) }],
    });
    const [next, later] = event.dates;

    for (const date of ['not-a-uuid', later.id.slice(0, 20), '']) {
      const body = await ficha(event.id, { date });
      expect([body.selectedDate, body.otherDates], date).toEqual([
        fecha(next),
        [fecha(later)],
      ]);
    }
  });

  it('reading the ficha writes nothing', async () => {
    const event = await fx.seedEvent(await fx.newFaculty(), {
      interestCount: 3,
    });
    const student = await createUser(prisma);
    const snapshot = () =>
      prisma.event.findUniqueOrThrow({
        where: { id: event.id },
        select: {
          updatedAt: true,
          interestCount: true,
          _count: { select: { interests: true, saves: true } },
        },
      });
    const before = await snapshot();

    for (const viewer of [undefined, student, fx.author]) {
      await ficha(event.id, {}, viewer);
    }

    expect(await snapshot()).toEqual(before);
  });
});
