import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import type { Dirent } from 'node:fs';
import { readdir, readFile, rm } from 'node:fs/promises';
import * as path from 'node:path';
import * as sharpModule from 'sharp';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type {
  EventAudience,
  EventCategory,
  EventModality,
  PublicationStatus,
} from '../src/generated/prisma';
import { normalizeEventTitle } from '../src/modules/events/event-rules';
import { FI_UNJU_FACULTY_ID } from '../src/modules/institutions/institutions.constants';
import type { PrismaService } from '../src/prisma/prisma.service';
import {
  bearer,
  createE2eApp,
  createUser,
  type E2eUser,
} from './support/e2e-app';

const sharp = sharpModule.default ?? sharpModule;

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR_MS);
const inDays = (days: number) => new Date(Date.now() + days * DAY_MS);
const iso = (date: Date) => date.toISOString();

const UPLOAD_ROOT = path.join(process.cwd(), 'public', 'uploads', 'events');
const DESCRIPTION =
  'Un taller práctico para aprender ramas, merges y pull requests con Git.';

type EventDateBody = { startsAt: string; endsAt?: string };
type EventBody = {
  title: string;
  description: string;
  category: EventCategory;
  facultyId: string;
  audience: EventAudience;
  modality: EventModality;
  place?: string;
  onlineUrl?: string;
  registrationUrl?: string;
  capacity?: number;
  isFree?: boolean;
  priceNote?: string;
  dates: EventDateBody[];
  confirmed: unknown;
  removeImages?: unknown;
};

function validEvent(overrides: Partial<EventBody> = {}): EventBody {
  return {
    title: `Taller de Git ${randomUUID().slice(0, 8)}`,
    description: DESCRIPTION,
    category: 'WORKSHOP',
    facultyId: FI_UNJU_FACULTY_ID,
    audience: 'UNIVERSITY',
    modality: 'IN_PERSON',
    place: 'Aula 15',
    dates: [{ startsAt: iso(inDays(7)) }],
    confirmed: true,
    ...overrides,
  };
}

type Upload = { buffer: Buffer; filename: string; contentType: string };

const jpeg = async (background: string): Promise<Upload> => ({
  buffer: await sharp({
    create: { width: 800, height: 600, channels: 3, background },
  })
    .jpeg()
    .toBuffer(),
  filename: 'flyer.jpg',
  contentType: 'image/jpeg',
});

const fakeImage: Upload = {
  buffer: Buffer.from('esto no es una imagen'),
  filename: 'flyer.png',
  contentType: 'image/png',
};

/** Every file under `dir`, as relative paths. */
async function storedFiles(dir = UPLOAD_ROOT, prefix = ''): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(
    (): Dirent[] => [],
  );
  const nested = await Promise.all(
    entries.map((entry) =>
      entry.isDirectory()
        ? storedFiles(path.join(dir, entry.name), `${prefix}${entry.name}/`)
        : Promise.resolve([`${prefix}${entry.name}`]),
    ),
  );
  return nested.flat().sort();
}

const diskPath = (publicPath: string) =>
  path.join(UPLOAD_ROOT, publicPath.replace(/^\/uploads\/events\//, ''));

/** Which of red, green and blue a stored flyer is made of. */
async function colorOf(publicPath: string) {
  // From a buffer: sharp keeps files it opens by path locked on Windows.
  const { dominant } = await sharp(
    await readFile(diskPath(publicPath)),
  ).stats();
  const channels = { red: dominant.r, green: dominant.g, blue: dominant.b };
  return Object.entries(channels).sort(([, a], [, b]) => b - a)[0][0];
}

type SeedExtra = {
  status?: PublicationStatus;
  reviewReason?: string;
  hiddenAt?: Date;
  interestCount?: number;
  createdAt?: Date;
};

/**
 * `PATCH /events/:id` and `DELETE /events/:id` (openspec events/publishing
 * «Editing an evento» and «Deleting an evento», events/interest «Marks follow
 * the evento's visibility»). Each probe uses a fresh account.
 */
describe('PATCH and DELETE /events/:id (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  const eventIds: string[] = [];

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
  });

  afterAll(async () => {
    for (const id of eventIds) {
      await rm(path.join(UPLOAD_ROOT, id), { recursive: true, force: true });
    }
    await app.close();
  });

  const api = () => request(app.getHttpServer());

  const patch = (user: E2eUser, id: string, body: unknown) =>
    api()
      .patch(`/api/v1/events/${id}`)
      .set('Authorization', bearer(app, user))
      .send(body as object);

  function multipart(
    req: request.Test,
    user: E2eUser,
    body: unknown,
    images: Upload[],
  ) {
    let sent = req
      .set('Authorization', bearer(app, user))
      .field('payload', JSON.stringify(body));
    for (const image of images) {
      sent = sent.attach('images', image.buffer, {
        filename: image.filename,
        contentType: image.contentType,
      });
    }
    return sent;
  }

  const patchMultipart = (
    user: E2eUser,
    id: string,
    body: unknown,
    images: Upload[] = [],
  ) => multipart(api().patch(`/api/v1/events/${id}`), user, body, images);

  const remove = (user: E2eUser, id: string) =>
    api()
      .delete(`/api/v1/events/${id}`)
      .set('Authorization', bearer(app, user));

  /** An evento written straight to the database, holding `body`. */
  async function seedEvent(
    author: E2eUser,
    body = validEvent(),
    extra: SeedExtra = {},
  ) {
    const { id } = await prisma.event.create({
      data: {
        authorId: author.id,
        facultyId: body.facultyId,
        title: body.title,
        normalizedTitle: normalizeEventTitle(body.title),
        description: body.description,
        category: body.category,
        audience: body.audience,
        modality: body.modality,
        place: body.place ?? null,
        onlineUrl: body.onlineUrl ?? null,
        registrationUrl: body.registrationUrl ?? null,
        capacity: body.capacity ?? null,
        isFree: body.isFree ?? false,
        priceNote: body.priceNote ?? null,
        ...extra,
        dates: {
          create: body.dates.map(({ startsAt, endsAt }) => ({
            startsAt: new Date(startsAt),
            endsAt: endsAt ? new Date(endsAt) : null,
          })),
        },
      },
      select: { id: true },
    });
    eventIds.push(id);
    return { id, body };
  }

  /** An evento published through the API with one flyer per color. */
  async function publishWithFlyers(author: E2eUser, colors: string[]) {
    const body = validEvent();
    const response = await multipart(
      api().post('/api/v1/events'),
      author,
      body,
      await Promise.all(colors.map(jpeg)),
    );
    expect(response.status).toBe(201);
    const id = response.body.event.id as string;
    eventIds.push(id);
    const rows = await prisma.eventImage.findMany({
      where: { eventId: id },
      orderBy: { position: 'asc' },
    });
    expect(rows).toHaveLength(colors.length);
    return { id, body, rows };
  }

  /** The evento's row, fechas, flyers (rows and files) and casos. */
  async function snapshot(id: string) {
    const [event, cases, files] = await Promise.all([
      prisma.event.findUniqueOrThrow({
        where: { id },
        include: {
          dates: { orderBy: { startsAt: 'asc' } },
          images: { orderBy: { position: 'asc' } },
        },
      }),
      prisma.moderationCase.findMany({ where: { eventId: id } }),
      storedFiles(path.join(UPLOAD_ROOT, id)),
    ]);
    return { event, cases, files };
  }

  const persistedDates = async (id: string) =>
    (
      await prisma.eventDate.findMany({
        where: { eventId: id },
        orderBy: { startsAt: 'asc' },
      })
    ).map(({ startsAt, endsAt }) => ({
      startsAt: iso(startsAt),
      ...(endsAt ? { endsAt: iso(endsAt) } : {}),
    }));

  async function expectUpdated(response: request.Response, id: string) {
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      outcome: 'UPDATED',
      reason: null,
      event: { id },
    });
    return prisma.event.findUniqueOrThrow({ where: { id } });
  }

  async function expectSentToReview(
    response: request.Response,
    id: string,
    author: E2eUser,
    reason: string,
  ) {
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      outcome: 'PENDING_REVIEW',
      reason,
      event: { id, status: 'PENDING_REVIEW' },
    });
    const row = await prisma.event.findUniqueOrThrow({ where: { id } });
    expect(row).toMatchObject({
      status: 'PENDING_REVIEW',
      reviewReason: reason,
    });
    const cases = await prisma.moderationCase.findMany({
      where: { eventId: id },
    });
    expect(cases).toEqual([
      expect.objectContaining({
        kind: 'PRIOR_REVIEW',
        status: 'OPEN',
        targetType: 'EVENT',
        eventId: id,
        targetAuthorId: author.id,
      }),
    ]);
    const history = await prisma.moderationEvent.findMany({
      where: { eventId: id },
    });
    expect(history).toEqual([
      expect.objectContaining({
        action: 'PRIOR_REVIEW_OPENED',
        targetType: 'EVENT',
        eventId: id,
        caseId: cases[0].id,
        actorId: null,
        targetUserId: author.id,
        reason,
        metadata: { label: row.title, previouslyPublished: true },
      }),
    ]);
    return row;
  }

  describe('Editing an evento', () => {
    it('«Author changes the place»: Aula 15 becomes Aula 8 and the evento stays Publicado', async () => {
      const author = await createUser(prisma);
      const { id, body } = await seedEvent(author);

      const response = await patch(author, id, { ...body, place: 'Aula 8' });

      const row = await expectUpdated(response, id);
      expect(response.body.event).toMatchObject({
        place: 'Aula 8',
        status: 'PUBLISHED',
      });
      expect(row).toMatchObject({
        place: 'Aula 8',
        status: 'PUBLISHED',
        reviewReason: null,
      });
      expect(
        await prisma.moderationCase.count({ where: { eventId: id } }),
      ).toBe(0);
    });

    it('replaces every editable field and the fechas as a whole', async () => {
      const author = await createUser(prisma);
      const { id } = await seedEvent(
        author,
        validEvent({
          registrationUrl: 'https://forms.example.com/git',
          capacity: 30,
          isFree: false,
          priceNote: 'Bono de $500',
          dates: [{ startsAt: iso(inDays(4)) }, { startsAt: iso(inDays(6)) }],
        }),
      );
      const dates = [
        { startsAt: iso(inDays(10)), endsAt: iso(inDays(10.1)) },
        { startsAt: iso(inDays(12)) },
      ];

      const response = await patch(author, id, {
        title: '  Charla   de Rust  ',
        description:
          'Una charla sobre ownership, borrowing y lifetimes en Rust.',
        category: 'TALK',
        facultyId: FI_UNJU_FACULTY_ID,
        audience: 'OPEN',
        modality: 'HYBRID',
        place: 'Auditorio',
        onlineUrl: 'https://meet.example.com/rust',
        isFree: true,
        dates,
        confirmed: true,
      });

      const row = await expectUpdated(response, id);
      expect(row).toMatchObject({
        title: 'Charla   de Rust',
        normalizedTitle: 'charla de rust',
        description:
          'Una charla sobre ownership, borrowing y lifetimes en Rust.',
        category: 'TALK',
        audience: 'OPEN',
        modality: 'HYBRID',
        place: 'Auditorio',
        onlineUrl: 'https://meet.example.com/rust',
        registrationUrl: null,
        capacity: null,
        isFree: true,
        priceNote: null,
        status: 'PUBLISHED',
      });
      expect(await persistedDates(id)).toEqual(dates);
      const sent = response.body.event.dates as { startsAt: string }[];
      expect(sent.map(({ startsAt }) => startsAt)).toEqual(
        dates.map(({ startsAt }) => startsAt),
      );
    });

    it('does not change the Me interesa count or its marks', async () => {
      const author = await createUser(prisma);
      const { id, body } = await seedEvent(author, validEvent(), {
        interestCount: 2,
      });
      const [first, second] = [
        await createUser(prisma),
        await createUser(prisma),
      ];
      await prisma.eventInterest.createMany({
        data: [first, second].map((user) => ({ eventId: id, userId: user.id })),
      });
      await prisma.eventSave.create({
        data: { eventId: id, userId: first.id },
      });
      const marks = () =>
        Promise.all([
          prisma.eventInterest.findMany({
            where: { eventId: id },
            orderBy: { userId: 'asc' },
          }),
          prisma.eventSave.findMany({ where: { eventId: id } }),
        ]);
      const before = await marks();

      const response = await patch(author, id, {
        ...body,
        title: 'Taller de Git avanzado',
      });

      const row = await expectUpdated(response, id);
      expect(response.body.event.interestCount).toBe(2);
      expect(row.interestCount).toBe(2);
      expect(await marks()).toEqual(before);
    });

    describe('only the author edits', () => {
      it.each([
        ['another account', 'USER'],
        ['a moderator', 'MODERATOR'],
      ] as const)(
        '«Someone else tries to edit»: %s is refused and nothing changes',
        async (_case, role) => {
          const author = await createUser(prisma);
          const { id, body } = await seedEvent(author);
          const before = await snapshot(id);

          const response = await patch(await createUser(prisma, role), id, {
            ...body,
            place: 'Aula 8',
          });

          expect(response.status).toBe(403);
          expect(response.body.message).toBe(
            'Solo el autor puede editar este evento',
          );
          expect(await snapshot(id)).toEqual(before);
        },
      );

      it('refuses another account sending flyers, writing none', async () => {
        const author = await createUser(prisma);
        const { id, body } = await seedEvent(author);
        const before = await snapshot(id);

        const response = await patchMultipart(
          await createUser(prisma),
          id,
          body,
          [await jpeg('red')],
        );

        expect(response.status).toBe(403);
        expect(await snapshot(id)).toEqual(before);
      });

      it('answers 404 for an evento that does not exist', async () => {
        const author = await createUser(prisma);

        const response = await patch(author, randomUUID(), validEvent());

        expect(response.status).toBe(404);
        expect(response.body.message).toBe('Evento no encontrado');
      });
    });

    describe('same rules as publishing', () => {
      const elevenDates = Array.from({ length: 11 }, (_, i) => ({
        startsAt: iso(inDays(3 + i)),
      }));

      it.each([
        [
          'a presencial evento without a place',
          { place: undefined },
          'place: indicá el aula o espacio, salvo que el evento sea virtual',
        ],
        [
          'an insecure link',
          { registrationUrl: 'http://forms.example.com/x' },
          'registrationUrl: los enlaces tienen que empezar con https://',
        ],
        [
          'eleven fechas',
          { dates: elevenDates },
          'dates: podés cargar hasta 10 fechas',
        ],
        [
          'no confirmation',
          { confirmed: false },
          'confirmed: confirmá que es un evento real y relacionado con la vida universitaria',
        ],
        [
          'a facultad that does not exist',
          { facultyId: randomUUID() },
          'facultyId: la facultad elegida no existe',
        ],
      ] as const)(
        'refuses %s, and nothing changes',
        async (_case, overrides: Partial<EventBody>, message) => {
          const author = await createUser(prisma);
          const { id, body } = await seedEvent(author);
          const before = await snapshot(id);

          const response = await patch(author, id, { ...body, ...overrides });

          expect(response.status).toBe(400);
          expect(response.body.message).toEqual(
            expect.arrayContaining([message]),
          );
          expect(await snapshot(id)).toEqual(before);
        },
      );

      it('refuses a fecha that lasts 7 days and 1 minute, and nothing changes', async () => {
        const author = await createUser(prisma);
        const { id, body } = await seedEvent(author);
        const before = await snapshot(id);
        const start = inDays(5);
        const dates = [
          {
            startsAt: iso(start),
            endsAt: iso(new Date(start.getTime() + 7 * DAY_MS + 60_000)),
          },
        ];

        const response = await patch(author, id, { ...body, dates });

        expect(response.status).toBe(400);
        expect(response.body.message).toEqual(
          expect.arrayContaining([
            'dates.0.endsAt: una fecha puede durar como máximo 7 días',
          ]),
        );
        expect(await snapshot(id)).toEqual(before);
      });

      it('accepts a fecha that lasts exactly 7 days', async () => {
        const author = await createUser(prisma);
        const { id, body } = await seedEvent(author);
        const startsAt = iso(inDays(5));
        const endsAt = iso(new Date(new Date(startsAt).getTime() + 7 * DAY_MS));

        await expectUpdated(
          await patch(author, id, { ...body, dates: [{ startsAt, endsAt }] }),
          id,
        );

        expect(await persistedDates(id)).toEqual([{ startsAt, endsAt }]);
      });

      it('does not accept removeImages when publishing', async () => {
        const author = await createUser(prisma);

        const response = await api()
          .post('/api/v1/events')
          .set('Authorization', bearer(app, author))
          .send(validEvent({ removeImages: true }));

        expect(response.status).toBe(400);
        expect(response.body.message).toEqual(
          expect.arrayContaining(['property removeImages should not exist']),
        );
        expect(
          await prisma.event.count({ where: { authorId: author.id } }),
        ).toBe(0);
      });
    });

    describe('fechas', () => {
      it('keeps fechas that already started, and adds a new one', async () => {
        const author = await createUser(prisma);
        const ended = {
          startsAt: iso(hoursAgo(50)),
          endsAt: iso(hoursAgo(48)),
        };
        const ongoing = { startsAt: iso(hoursAgo(1)) };
        const { id, body } = await seedEvent(
          author,
          validEvent({
            dates: [ended, ongoing, { startsAt: iso(inDays(5)) }],
          }),
        );
        const dates = [ended, ongoing, { startsAt: iso(inDays(9)) }];

        await expectUpdated(await patch(author, id, { ...body, dates }), id);

        expect(await persistedDates(id)).toEqual(dates);
      });

      it('«Shared fecha link after an edit»: an unchanged fecha keeps its id and its link, a fecha whose time changed gets a new one', async () => {
        const author = await createUser(prisma);
        const kept = { startsAt: iso(inDays(7)) };
        const movedStart = inDays(8);
        const moved = {
          startsAt: iso(movedStart),
          endsAt: iso(new Date(movedStart.getTime() + 2 * HOUR_MS)),
        };
        const { id, body } = await seedEvent(
          author,
          validEvent({ dates: [kept, moved] }),
        );
        const [keptRow, movedRow] = await prisma.eventDate.findMany({
          where: { eventId: id },
          orderBy: { startsAt: 'asc' },
        });
        const movedTo = {
          startsAt: moved.startsAt,
          endsAt: iso(new Date(movedStart.getTime() + 3 * HOUR_MS)),
        };
        const added = { startsAt: iso(inDays(12)) };

        await expectUpdated(
          await patch(author, id, {
            ...body,
            place: 'Aula 8',
            dates: [added, kept, movedTo],
          }),
          id,
        );

        const rows = await prisma.eventDate.findMany({
          where: { eventId: id },
          orderBy: { startsAt: 'asc' },
        });
        expect(
          rows.map(({ startsAt, endsAt }) => ({
            startsAt: iso(startsAt),
            endsAt: endsAt && iso(endsAt),
          })),
        ).toEqual([
          { ...kept, endsAt: null },
          movedTo,
          { ...added, endsAt: null },
        ]);
        expect(rows[0].id).toBe(keptRow.id);
        expect([keptRow.id, movedRow.id]).not.toContain(rows[1].id);
        expect([keptRow.id, movedRow.id]).not.toContain(rows[2].id);
        const ficha = await api().get(`/api/v1/events/${id}`).query({
          date: keptRow.id,
        });
        expect(ficha.status).toBe(200);
        expect(ficha.body).toMatchObject({
          place: 'Aula 8',
          selectedDate: {
            id: keptRow.id,
            startsAt: kept.startsAt,
            endsAt: null,
          },
        });
      });

      it.each([
        [
          'a past fecha the evento did not have',
          () => [{ startsAt: iso(hoursAgo(30)) }],
          'dates.0.startsAt: la fecha 1 tiene que empezar en el futuro',
        ],
        [
          'a past fecha with a different end',
          (past: EventDateBody) => [
            { startsAt: iso(inDays(3)) },
            { startsAt: past.startsAt, endsAt: iso(hoursAgo(40)) },
          ],
          'dates.1.startsAt: la fecha 2 tiene que empezar en el futuro',
        ],
        [
          'a past fecha moved to another past time',
          (past: EventDateBody) => [
            {
              startsAt: iso(
                new Date(new Date(past.startsAt).getTime() - HOUR_MS),
              ),
              endsAt: past.endsAt,
            },
          ],
          'dates.0.startsAt: la fecha 1 tiene que empezar en el futuro',
        ],
        [
          'a fecha more than a year away',
          () => [{ startsAt: iso(inDays(400)) }],
          'dates.0.startsAt: la fecha 1 tiene que empezar dentro del próximo año',
        ],
      ])(
        'refuses %s, and nothing changes',
        async (_case, datesFor, message) => {
          const author = await createUser(prisma);
          const past = {
            startsAt: iso(hoursAgo(50)),
            endsAt: iso(hoursAgo(48)),
          };
          const { id, body } = await seedEvent(
            author,
            validEvent({ dates: [past, { startsAt: iso(inDays(5)) }] }),
          );
          const before = await snapshot(id);

          const response = await patch(author, id, {
            ...body,
            dates: datesFor(past),
          });

          expect(response.status).toBe(400);
          expect(response.body.message).toEqual(
            expect.arrayContaining([message]),
          );
          expect(await snapshot(id)).toEqual(before);
        },
      );
    });

    describe('automatic checks', () => {
      it('refuses an edit that makes it a duplicate of another evento, naming it', async () => {
        const author = await createUser(prisma);
        const startsAt = iso(inDays(9));
        const existing = await seedEvent(
          author,
          validEvent({ title: 'Taller de Git', dates: [{ startsAt }] }),
        );
        const { id, body } = await seedEvent(author);
        const before = await snapshot(id);

        const response = await patch(author, id, {
          ...body,
          title: 'taller de  GIT',
          dates: [{ startsAt }],
        });

        expect(response.status).toBe(409);
        expect(response.body).toMatchObject({
          code: 'DUPLICATE_EVENT',
          eventId: existing.id,
          message: 'Ya publicaste este evento para esa fecha',
        });
        expect(await snapshot(id)).toEqual(before);
      });

      it('lets an account at the creation limit edit', async () => {
        const author = await createUser(prisma);
        for (const hours of [20, 15, 10, 5]) {
          await seedEvent(author, validEvent(), { createdAt: hoursAgo(hours) });
        }
        const { id, body } = await seedEvent(author, validEvent(), {
          createdAt: hoursAgo(1),
        });
        const { createdAt } = await prisma.event.findUniqueOrThrow({
          where: { id },
        });

        const row = await expectUpdated(
          await patch(author, id, { ...body, place: 'Aula 8' }),
          id,
        );

        expect(row.createdAt).toEqual(createdAt);
        expect(
          await prisma.event.count({ where: { authorId: author.id } }),
        ).toBe(5);
      });

      it('does not count edits toward the creation limit', async () => {
        const author = await createUser(prisma);
        for (const hours of [20, 15, 10, 5]) {
          await seedEvent(author, validEvent(), { createdAt: hoursAgo(hours) });
        }
        const { id, body } = await seedEvent(author, validEvent(), {
          createdAt: hoursAgo(30),
        });
        await expectUpdated(
          await patch(author, id, { ...body, place: 'Aula 8' }),
          id,
        );

        const response = await api()
          .post('/api/v1/events')
          .set('Authorization', bearer(app, author))
          .send(validEvent());

        expect(response.status).toBe(201);
        eventIds.push(response.body.event.id as string);
      });
    });

    describe('revisión previa', () => {
      it('sends a published evento back when the account is now unverified', async () => {
        const author = await createUser(prisma);
        const { id, body } = await seedEvent(author);
        await prisma.user.update({
          where: { id: author.id },
          data: { emailVerified: false },
        });

        await expectSentToReview(
          await patch(author, id, { ...body, place: 'Aula 8' }),
          id,
          author,
          'UNVERIFIED_EMAIL',
        );
      });

      it('sends a published evento back when its author has 2 eventos retirados', async () => {
        const author = await createUser(prisma);
        await seedEvent(author, validEvent(), { status: 'REMOVED' });
        await seedEvent(author, validEvent(), { status: 'REMOVED' });
        const { id, body } = await seedEvent(author);

        await expectSentToReview(
          await patch(author, id, { ...body, place: 'Aula 8' }),
          id,
          author,
          'REPEATED_EVENT_REMOVALS',
        );
      });

      it.each([
        ['registration', { registrationUrl: 'https://bit.ly/abc' }],
        [
          'online',
          { modality: 'HYBRID', onlineUrl: 'https://www.tinyurl.com/charla' },
        ],
      ] as const)(
        'sends a published evento back when the edit adds a shortened %s link',
        async (_case, links: Partial<EventBody>) => {
          const author = await createUser(prisma);
          const { id, body } = await seedEvent(author);

          const row = await expectSentToReview(
            await patch(author, id, { ...body, ...links }),
            id,
            author,
            'URL_SHORTENER',
          );
          expect(row).toMatchObject(links);
        },
      );

      it('keeps it published when the shortened link was already there', async () => {
        const author = await createUser(prisma);
        const { id, body } = await seedEvent(
          author,
          validEvent({ registrationUrl: 'https://bit.ly/abc' }),
        );

        const row = await expectUpdated(
          await patch(author, id, { ...body, place: 'Aula 8' }),
          id,
        );

        expect(row).toMatchObject({ status: 'PUBLISHED', place: 'Aula 8' });
        expect(
          await prisma.moderationCase.count({ where: { eventId: id } }),
        ).toBe(0);
      });

      it('keeps an evento in revisión previa with its reason and its caso', async () => {
        const author = await createUser(prisma, 'USER', {
          createdAt: new Date(),
        });
        const { id, body } = await seedEvent(author, validEvent(), {
          status: 'PENDING_REVIEW',
          reviewReason: 'NEW_ACCOUNT',
        });
        const caso = await prisma.moderationCase.create({
          data: {
            kind: 'PRIOR_REVIEW',
            targetType: 'EVENT',
            eventId: id,
            targetAuthorId: author.id,
          },
        });

        const response = await patch(author, id, {
          ...body,
          registrationUrl: 'https://bit.ly/abc',
        });

        const row = await expectUpdated(response, id);
        expect(response.body.event.status).toBe('PENDING_REVIEW');
        expect(row).toMatchObject({
          status: 'PENDING_REVIEW',
          reviewReason: 'NEW_ACCOUNT',
          registrationUrl: 'https://bit.ly/abc',
        });
        expect(
          await prisma.moderationCase.findMany({ where: { eventId: id } }),
        ).toEqual([caso]);
      });

      it('keeps a hidden evento hidden', async () => {
        const author = await createUser(prisma, 'USER', {
          emailVerified: false,
        });
        const hiddenAt = hoursAgo(2);
        const { id, body } = await seedEvent(author, validEvent(), {
          status: 'HIDDEN',
          hiddenAt,
        });

        const row = await expectUpdated(
          await patch(author, id, {
            ...body,
            registrationUrl: 'https://bit.ly/abc',
          }),
          id,
        );

        expect(row).toMatchObject({ status: 'HIDDEN', hiddenAt });
        expect(
          await prisma.moderationCase.count({ where: { eventId: id } }),
        ).toBe(0);
      });

      describe('while a reportes caso is open', () => {
        const UNDER_REPORT_MESSAGE =
          'Este evento tiene reportes pendientes de revisión. Vas a poder hacer este cambio cuando moderación decida.';

        /** A published evento with one report, filed through the API. */
        async function reported() {
          const author = await createUser(prisma);
          const seeded = await seedEvent(author);
          const filed = await api()
            .post('/api/v1/reports')
            .set('Authorization', bearer(app, await createUser(prisma)))
            .send({
              targetType: 'EVENT',
              targetId: seeded.id,
              reason: 'NO_RELACIONADO',
            });
          expect(filed.status).toBe(202);
          const caso = await prisma.moderationCase.findFirstOrThrow({
            where: { eventId: seeded.id, kind: 'REPORTS', status: 'OPEN' },
          });
          return { author, caso, ...seeded };
        }

        it('refuses an edit that would send it to revisión previa, and nothing changes', async () => {
          const { author, caso, id, body } = await reported();
          const before = await snapshot(id);

          const response = await patch(author, id, {
            ...body,
            registrationUrl: 'https://bit.ly/x',
          });

          expect(response.status).toBe(409);
          expect(response.body).toMatchObject({
            code: 'EVENT_UNDER_REPORT',
            message: UNDER_REPORT_MESSAGE,
          });
          expect(await snapshot(id)).toEqual(before);
          expect(before.event.status).toBe('PUBLISHED');
          expect(before.cases).toEqual([
            expect.objectContaining({ id: caso.id, status: 'OPEN' }),
          ]);
          expect(
            await prisma.moderationCase.count({
              where: { eventId: id, kind: 'PRIOR_REVIEW' },
            }),
          ).toBe(0);
        });

        it('takes an edit that does not send it to revisión previa', async () => {
          const { author, caso, id, body } = await reported();

          const row = await expectUpdated(
            await patch(author, id, {
              ...body,
              description: `${DESCRIPTION} Traé tu notebook.`,
            }),
            id,
          );

          expect(row).toMatchObject({
            status: 'PUBLISHED',
            description: `${DESCRIPTION} Traé tu notebook.`,
          });
          expect(
            await prisma.moderationCase.findMany({ where: { eventId: id } }),
          ).toEqual([expect.objectContaining({ id: caso.id, status: 'OPEN' })]);
        });

        it('takes it once moderación decides the caso', async () => {
          const { author, caso, id, body } = await reported();
          await api()
            .post(`/api/v1/moderation/cases/${caso.id}/decision`)
            .set(
              'Authorization',
              bearer(app, await createUser(prisma, 'ADMIN')),
            )
            .send({
              decision: 'KEEP_VISIBLE',
              reason: 'Decisión e2e con su motivo.',
            })
            .expect(201);

          const response = await patch(author, id, {
            ...body,
            registrationUrl: 'https://bit.ly/x',
          });

          expect(response.status).toBe(200);
          expect(response.body).toMatchObject({
            outcome: 'PENDING_REVIEW',
            reason: 'URL_SHORTENER',
            event: { id, status: 'PENDING_REVIEW' },
          });
          expect(
            await prisma.moderationCase.findMany({
              where: { eventId: id },
              orderBy: { openedAt: 'asc' },
            }),
          ).toEqual([
            expect.objectContaining({
              id: caso.id,
              kind: 'REPORTS',
              status: 'CLOSED',
            }),
            expect.objectContaining({ kind: 'PRIOR_REVIEW', status: 'OPEN' }),
          ]);
        });
      });
    });

    describe('statuses that cannot be edited', () => {
      it('refuses to edit a REMOVED evento, which goes through an appeal', async () => {
        const author = await createUser(prisma);
        const { id, body } = await seedEvent(author, validEvent(), {
          status: 'REMOVED',
        });
        const before = await snapshot(id);

        const response = await patch(author, id, { ...body, place: 'Aula 8' });

        expect(response.status).toBe(409);
        expect(response.body).toMatchObject({
          code: 'EVENT_NOT_EDITABLE',
          message:
            'Este evento fue retirado y no se puede editar. Si no estás de acuerdo, podés apelar el retiro.',
        });
        expect(await snapshot(id)).toEqual(before);
      });
    });

    // CONTEXT.md «Rechazo en revisión previa»: its author can correct and
    // resubmit it; saving the edit is the resubmission.
    describe('a rechazado evento', () => {
      async function rejected(author: E2eUser) {
        const seeded = await seedEvent(
          author,
          validEvent({ registrationUrl: 'https://bit.ly/abc' }),
          { status: 'REJECTED', reviewReason: 'URL_SHORTENER' },
        );
        const rejection = await prisma.moderationCase.create({
          data: {
            kind: 'PRIOR_REVIEW',
            status: 'CLOSED',
            targetType: 'EVENT',
            eventId: seeded.id,
            targetAuthorId: author.id,
            decision: 'REJECT',
            decisionReason: 'El enlace acortado no lleva a la inscripción.',
            decidedById: (await createUser(prisma, 'MODERATOR')).id,
            closedAt: hoursAgo(1),
          },
        });
        return { ...seeded, rejection };
      }

      it('is resubmitted to revisión previa when its author saves a correction', async () => {
        const author = await createUser(prisma);
        const { id, body, rejection } = await rejected(author);

        const response = await patch(author, id, {
          ...body,
          registrationUrl: 'https://forms.example.com/git',
        });

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({
          outcome: 'PENDING_REVIEW',
          reason: 'RESUBMITTED',
          event: {
            id,
            status: 'PENDING_REVIEW',
            registrationUrl: 'https://forms.example.com/git',
          },
        });
        const row = await prisma.event.findUniqueOrThrow({ where: { id } });
        expect(row).toMatchObject({
          status: 'PENDING_REVIEW',
          reviewReason: 'RESUBMITTED',
          registrationUrl: 'https://forms.example.com/git',
        });
        const editable = await api()
          .get(`/api/v1/events/${id}/edit`)
          .set('Authorization', bearer(app, author));
        expect(editable.status).toBe(200);
        expect(editable.body).toMatchObject({
          status: 'PENDING_REVIEW',
          reviewReason: 'RESUBMITTED',
        });
        const cases = await prisma.moderationCase.findMany({
          where: { eventId: id },
        });
        const opened = cases.filter((caso) => caso.id !== rejection.id);
        expect(cases).toContainEqual(rejection);
        expect(opened).toEqual([
          expect.objectContaining({
            kind: 'PRIOR_REVIEW',
            status: 'OPEN',
            targetType: 'EVENT',
            eventId: id,
            targetAuthorId: author.id,
          }),
        ]);
        expect(
          await prisma.moderationEvent.findMany({ where: { eventId: id } }),
        ).toEqual([
          expect.objectContaining({
            action: 'RESUBMITTED',
            targetType: 'EVENT',
            eventId: id,
            caseId: opened[0].id,
            actorId: author.id,
            targetUserId: author.id,
            reason: 'RESUBMITTED',
            metadata: { label: row.title },
          }),
        ]);
      });

      it('is resubmitted once when two corrections are saved at the same time', async () => {
        const author = await createUser(prisma);
        const { id, body } = await rejected(author);

        const responses = await Promise.all([
          patch(author, id, {
            ...body,
            registrationUrl: 'https://forms.example.com/git',
          }),
          patch(author, id, {
            ...body,
            registrationUrl: 'https://forms.example.com/taller',
          }),
        ]);

        // The second save either waited for the first (409) or started after
        // it committed, when the evento was already in revisión previa (200).
        expect([
          [200, 409],
          [200, 200],
        ]).toContainEqual(responses.map(({ status }) => status).sort());
        for (const refused of responses.filter(
          ({ status }) => status === 409,
        )) {
          expect(refused.body).toMatchObject({
            code: 'EVENT_CHANGED',
            message:
              'El evento cambió mientras lo editabas. Recargá la página y probá de nuevo.',
          });
        }
        expect(
          await prisma.moderationCase.findMany({
            where: { eventId: id, status: 'OPEN' },
            select: { kind: true },
          }),
        ).toEqual([{ kind: 'PRIOR_REVIEW' }]);
        expect(
          await prisma.moderationEvent.count({
            where: { eventId: id, action: 'RESUBMITTED' },
          }),
        ).toBe(1);
      });

      it('follows the same rules as any edit, and stays rechazado when refused', async () => {
        const author = await createUser(prisma);
        const { id, body } = await rejected(author);
        const before = await snapshot(id);

        const response = await patch(author, id, {
          ...body,
          registrationUrl: 'http://forms.example.com/git',
        });

        expect(response.status).toBe(400);
        expect(response.body.message).toEqual(
          expect.arrayContaining([
            'registrationUrl: los enlaces tienen que empezar con https://',
          ]),
        );
        expect(await snapshot(id)).toEqual(before);
        expect(
          await prisma.moderationEvent.count({ where: { eventId: id } }),
        ).toBe(0);
      });

      it('is not resubmitted as a duplicate of another live evento', async () => {
        const author = await createUser(prisma);
        const startsAt = iso(inDays(9));
        const existing = await seedEvent(
          author,
          validEvent({ title: 'Taller de Git', dates: [{ startsAt }] }),
        );
        const { id, body } = await rejected(author);
        const before = await snapshot(id);

        const response = await patch(author, id, {
          ...body,
          title: 'Taller de Git',
          dates: [{ startsAt }],
        });

        expect(response.status).toBe(409);
        expect(response.body).toMatchObject({
          code: 'DUPLICATE_EVENT',
          eventId: existing.id,
        });
        expect(await snapshot(id)).toEqual(before);
      });
    });

    describe('flyers', () => {
      it('replaces the whole set with the images sent, in order, leaving only the new files', async () => {
        const author = await createUser(prisma);
        const {
          id,
          body,
          rows: old,
        } = await publishWithFlyers(author, ['red', 'green']);

        const response = await patchMultipart(author, id, body, [
          await jpeg('blue'),
          await jpeg('red'),
          await jpeg('lime'),
        ]);

        await expectUpdated(response, id);
        const rows = await prisma.eventImage.findMany({
          where: { eventId: id },
          orderBy: { position: 'asc' },
        });
        expect(rows.map((row) => row.position)).toEqual([0, 1, 2]);
        for (const row of rows) {
          expect(row.path).toMatch(
            new RegExp(
              `^/uploads/events/${id}/${row.position}-[0-9a-f]+\\.webp$`,
            ),
          );
        }
        for (const { path: oldPath } of old) {
          expect(rows.map((row) => row.path)).not.toContain(oldPath);
        }
        expect(await storedFiles(path.join(UPLOAD_ROOT, id))).toEqual(
          rows.map((row) => path.posix.basename(row.path)).sort(),
        );
        expect(await Promise.all(rows.map((row) => colorOf(row.path)))).toEqual(
          ['blue', 'red', 'green'],
        );
        expect(response.body.event.images).toEqual(
          rows.map(({ position, path }) => ({ position, path })),
        );
      });

      it.each([
        ['as JSON', 'json'],
        ['as multipart without images', 'multipart'],
      ] as const)(
        'keeps the current images when the edit comes %s',
        async (_case, transport) => {
          const author = await createUser(prisma);
          const { id, body } = await publishWithFlyers(author, ['red']);
          const before = await snapshot(id);
          const edit = { ...body, place: 'Aula 8' };

          const response =
            transport === 'json'
              ? await patch(author, id, edit)
              : await patchMultipart(author, id, edit);

          const row = await expectUpdated(response, id);
          expect(row.place).toBe('Aula 8');
          const after = await snapshot(id);
          expect(after.event.images).toEqual(before.event.images);
          expect(after.files).toEqual(before.files);
        },
      );

      it('removes every image with removeImages', async () => {
        const author = await createUser(prisma);
        const { id, body } = await publishWithFlyers(author, ['red', 'green']);

        const response = await patch(author, id, {
          ...body,
          removeImages: true,
        });

        await expectUpdated(response, id);
        expect(response.body.event.images).toEqual([]);
        expect(await prisma.eventImage.count({ where: { eventId: id } })).toBe(
          0,
        );
        expect(await storedFiles(path.join(UPLOAD_ROOT, id))).toEqual([]);
      });

      it('refuses removeImages together with images, and nothing changes', async () => {
        const author = await createUser(prisma);
        const { id, body } = await publishWithFlyers(author, ['red']);
        const before = await snapshot(id);

        const response = await patchMultipart(
          author,
          id,
          { ...body, removeImages: true },
          [await jpeg('blue')],
        );

        expect(response.status).toBe(400);
        expect(response.body.message).toEqual(
          expect.arrayContaining([
            'removeImages: no podés quitar las imágenes y subir otras a la vez',
          ]),
        );
        expect(await snapshot(id)).toEqual(before);
      });

      it('refuses a fake image, keeping the evento, its old rows and its old files', async () => {
        const author = await createUser(prisma);
        const { id, body } = await publishWithFlyers(author, ['red', 'green']);
        const before = await snapshot(id);

        const response = await patchMultipart(
          author,
          id,
          { ...body, place: 'Aula 8' },
          [await jpeg('blue'), fakeImage],
        );

        expect(response.status).toBe(400);
        expect(response.body.message).toEqual(
          expect.arrayContaining([
            'images.1: no pudimos leer la imagen. Subí un archivo JPG, PNG o WebP.',
          ]),
        );
        expect(await snapshot(id)).toEqual(before);
      });
    });
  });

  describe('Deleting an evento', () => {
    it('«Author deletes an evento»: keeps the row, fechas, flyers and marks, and answers 404 afterwards', async () => {
      const author = await createUser(prisma);
      const { id, body } = await publishWithFlyers(author, ['red']);
      const fan = await createUser(prisma);
      await prisma.eventInterest.create({
        data: { eventId: id, userId: fan.id },
      });
      await prisma.eventSave.create({ data: { eventId: id, userId: fan.id } });
      const before = await snapshot(id);
      const marks = () =>
        Promise.all([
          prisma.eventInterest.findMany({ where: { eventId: id } }),
          prisma.eventSave.findMany({ where: { eventId: id } }),
        ]);
      const marksBefore = await marks();
      const start = Date.now();

      const response = await remove(author, id);

      expect(response.status).toBe(204);
      expect(response.body).toEqual({});
      const after = await snapshot(id);
      expect(after.event.deletedAt).not.toBeNull();
      expect(after.event.deletedAt!.getTime()).toBeGreaterThanOrEqual(
        start - 1000,
      );
      const {
        deletedAt: _deletedAt,
        updatedAt: _updatedAt,
        ...kept
      } = after.event;
      const {
        deletedAt: _before,
        updatedAt: _beforeUpdated,
        ...keptBefore
      } = before.event;
      expect(kept).toEqual(keptBefore);
      expect(after.files).toEqual(before.files);
      expect(await marks()).toEqual(marksBefore);

      // TODO(4.3): the ficha of a deleted evento answers 404; asserted there.
      const again = await remove(author, id);
      expect(again.status).toBe(404);
      expect(again.body.message).toBe('Evento no encontrado');
      const edit = await patch(author, id, body);
      expect(edit.status).toBe(404);
      expect(edit.body.message).toBe('Evento no encontrado');
    });

    it('keeps its casos, reportes and history pointing at it', async () => {
      const author = await createUser(prisma);
      const reporter = await createUser(prisma);
      const { id } = await seedEvent(author);
      const caso = await prisma.moderationCase.create({
        data: {
          kind: 'REPORTS',
          targetType: 'EVENT',
          eventId: id,
          targetAuthorId: author.id,
        },
      });
      const report = await prisma.report.create({
        data: {
          caseId: caso.id,
          reporterId: reporter.id,
          reason: 'SPAM_O_REPETIDO',
          targetType: 'EVENT',
          eventId: id,
        },
      });
      const entry = await prisma.moderationEvent.create({
        data: {
          action: 'REPORT_FILED',
          actorId: reporter.id,
          targetType: 'EVENT',
          eventId: id,
          targetUserId: author.id,
          caseId: caso.id,
          metadata: { label: 'Taller de Git' },
        },
      });

      expect((await remove(author, id)).status).toBe(204);

      expect(
        await prisma.moderationCase.findUniqueOrThrow({
          where: { id: caso.id },
        }),
      ).toEqual(caso);
      expect(
        await prisma.report.findUniqueOrThrow({ where: { id: report.id } }),
      ).toEqual(report);
      expect(
        await prisma.moderationEvent.findUniqueOrThrow({
          where: { id: entry.id },
        }),
      ).toEqual(entry);
      expect(caso.eventId).toBe(id);
    });

    it.each([
      ['another account', 'USER'],
      ['a moderator', 'MODERATOR'],
    ] as const)(
      'refuses a delete from %s, and nothing changes',
      async (_case, role) => {
        const author = await createUser(prisma);
        const { id } = await seedEvent(author);
        const before = await snapshot(id);

        const response = await remove(await createUser(prisma, role), id);

        expect(response.status).toBe(403);
        expect(response.body.message).toBe(
          'Solo el autor puede eliminar este evento',
        );
        expect(await snapshot(id)).toEqual(before);
      },
    );

    it.each(['PENDING_REVIEW', 'HIDDEN', 'REMOVED', 'REJECTED'] as const)(
      'deletes an evento in %s',
      async (status) => {
        const author = await createUser(prisma);
        const { id } = await seedEvent(author, validEvent(), { status });

        expect((await remove(author, id)).status).toBe(204);

        expect(
          await prisma.event.findUniqueOrThrow({ where: { id } }),
        ).toMatchObject({ status, deletedAt: expect.any(Date) });
      },
    );

    it('answers 404 for an evento that does not exist', async () => {
      const response = await remove(await createUser(prisma), randomUUID());

      expect(response.status).toBe(404);
      expect(response.body.message).toBe('Evento no encontrado');
    });
  });
});
