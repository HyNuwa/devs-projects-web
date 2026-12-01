import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import type { Dirent } from 'node:fs';
import { readdir, rm } from 'node:fs/promises';
import * as path from 'node:path';
import * as sharpModule from 'sharp';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { PublicationStatus } from '../src/generated/prisma';
import { normalizeEventTitle } from '../src/modules/events/event-rules';
import { FI_UNJU_FACULTY_ID } from '../src/modules/institutions/institutions.constants';
import { PublicationPolicy } from '../src/modules/moderation/publication-policy.service';
import type { PrismaService } from '../src/prisma/prisma.service';
import {
  bearer,
  createE2eApp,
  createSubject,
  createUser,
  type E2eUser,
} from './support/e2e-app';

const sharp = sharpModule.default ?? sharpModule;

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR_MS);
const daysAgo = (days: number) => hoursAgo(days * 24);
const inDays = (days: number) => new Date(Date.now() + days * DAY_MS);
const iso = (date: Date) => date.toISOString();

const UPLOAD_ROOT = path.join(process.cwd(), 'public', 'uploads', 'events');
const DESCRIPTION =
  'Un taller práctico para aprender ramas, merges y pull requests con Git.';

function validEvent(overrides: Record<string, unknown> = {}) {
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

/** Jujuy is UTC-3 all year, so its wall clock is the UTC one three hours back. */
function jujuyLabel(instant: string) {
  const wall = new Date(new Date(instant).getTime() - 3 * HOUR_MS);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(wall.getUTCDate())}/${pad(wall.getUTCMonth() + 1)} a las ${pad(wall.getUTCHours())}:${pad(wall.getUTCMinutes())}`;
}

/** Every file under the events upload root, as relative paths. */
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

type SeedOptions = {
  title?: string;
  starts?: Date[];
  status?: PublicationStatus;
  deletedAt?: Date | null;
  createdAt?: Date;
};

/**
 * `POST /events` checks (openspec events/publishing «Automatic checks before
 * publishing an evento» and «Revisión previa for eventos», moderation/publication
 * «Revisión previa»). Each probe uses a fresh account, so its eventos are exactly
 * the ones the test seeded or published.
 */
describe('POST /events checks (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let moderator: E2eUser;

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
    moderator = await createUser(prisma, 'MODERATOR');
  });

  /** Authors whose flyers, if a refusal ever let them through, are removed. */
  const flyerAuthors: E2eUser[] = [];

  afterAll(async () => {
    const leftovers = await prisma.event.findMany({
      where: { authorId: { in: flyerAuthors.map((author) => author.id) } },
      select: { id: true },
    });
    for (const { id } of leftovers) {
      await rm(path.join(UPLOAD_ROOT, id), { recursive: true, force: true });
    }
    await app.close();
  });

  function post(author: E2eUser, body: Record<string, unknown>) {
    return request(app.getHttpServer())
      .post('/api/v1/events')
      .set('Authorization', bearer(app, author))
      .send(body);
  }

  const eventsOf = (author: E2eUser) =>
    prisma.event.findMany({
      where: { authorId: author.id },
      orderBy: { createdAt: 'asc' },
    });

  async function seedEvent(
    author: E2eUser,
    {
      title = `Charla ${randomUUID().slice(0, 8)}`,
      starts = [inDays(7)],
      status = 'PUBLISHED',
      deletedAt = null,
      createdAt,
    }: SeedOptions = {},
  ) {
    return prisma.event.create({
      data: {
        authorId: author.id,
        facultyId: FI_UNJU_FACULTY_ID,
        title,
        normalizedTitle: normalizeEventTitle(title),
        description: DESCRIPTION,
        category: 'TALK',
        audience: 'UNIVERSITY',
        modality: 'IN_PERSON',
        place: 'Aula 15',
        status,
        deletedAt,
        ...(createdAt ? { createdAt } : {}),
        dates: { create: starts.map((startsAt) => ({ startsAt })) },
      },
      select: { id: true, createdAt: true },
    });
  }

  /** An evento retired by a moderator at `retiredAt`, through a closed caso. */
  async function seedRetiredEvent(
    author: E2eUser,
    retiredAt: Date,
    {
      deletedAt = null,
      restored = false,
    }: { deletedAt?: Date | null; restored?: boolean } = {},
  ) {
    const event = await seedEvent(author, {
      status: restored ? 'PUBLISHED' : 'REMOVED',
      deletedAt,
    });
    await prisma.moderationCase.create({
      data: {
        kind: 'REPORTS',
        status: 'CLOSED',
        targetType: 'EVENT',
        eventId: event.id,
        targetAuthorId: author.id,
        openedAt: retiredAt,
        closedAt: retiredAt,
        decision: 'REMOVE',
        decidedById: moderator.id,
        decisionReason: 'Publicidad que no es de la vida universitaria',
        revertedAt: restored ? new Date() : null,
      },
    });
    return event;
  }

  async function expectPublished(response: request.Response, author: E2eUser) {
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      outcome: 'PUBLISHED',
      reason: null,
      event: { authorId: author.id, status: 'PUBLISHED' },
    });
    const row = await prisma.event.findUniqueOrThrow({
      where: { id: response.body.event.id as string },
    });
    expect(row).toMatchObject({ status: 'PUBLISHED', reviewReason: null });
    expect(
      await prisma.moderationCase.count({ where: { eventId: row.id } }),
    ).toBe(0);
    return row;
  }

  async function expectPendingReview(
    response: request.Response,
    author: E2eUser,
    reason: string,
  ) {
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      outcome: 'PENDING_REVIEW',
      reason,
      event: { authorId: author.id, status: 'PENDING_REVIEW' },
    });
    const row = await prisma.event.findUniqueOrThrow({
      where: { id: response.body.event.id as string },
    });
    expect(row).toMatchObject({
      authorId: author.id,
      status: 'PENDING_REVIEW',
      reviewReason: reason,
    });

    const cases = await prisma.moderationCase.findMany({
      where: { eventId: row.id },
    });
    expect(cases).toEqual([
      expect.objectContaining({
        kind: 'PRIOR_REVIEW',
        status: 'OPEN',
        targetType: 'EVENT',
        eventId: row.id,
        materialId: null,
        courseReviewId: null,
        examExperienceId: null,
        targetAuthorId: author.id,
      }),
    ]);
    const history = await prisma.moderationEvent.findMany({
      where: { eventId: row.id },
    });
    expect(history).toEqual([
      expect.objectContaining({
        action: 'PRIOR_REVIEW_OPENED',
        targetType: 'EVENT',
        eventId: row.id,
        caseId: cases[0].id,
        actorId: null,
        targetUserId: author.id,
        reason,
        metadata: { label: row.title },
      }),
    ]);
    return row;
  }

  describe('Automatic checks before publishing an evento', () => {
    describe('creation limit', () => {
      it('refuses the 6th evento published in a day, saying when it can publish again', async () => {
        const author = await createUser(prisma);
        for (let i = 0; i < 5; i++) {
          expect((await post(author, validEvent())).status).toBe(201);
        }
        const [first] = await eventsOf(author);

        const response = await post(author, validEvent());

        const retryAt = iso(new Date(first.createdAt.getTime() + DAY_MS));
        expect(response.status).toBe(429);
        expect(response.body).toMatchObject({
          code: 'EVENT_LIMIT',
          retryAt,
          message: `Llegaste al límite de 5 eventos por día. Podés volver a publicar desde el ${jujuyLabel(retryAt)}.`,
        });
        expect(await eventsOf(author)).toHaveLength(5);
      });

      it('counts deleted, pending, hidden and rejected eventos, retrying from the oldest one in the window', async () => {
        const author = await createUser(prisma);
        const oldest = await seedEvent(author, { createdAt: hoursAgo(23) });
        await seedEvent(author, {
          createdAt: hoursAgo(20),
          deletedAt: hoursAgo(19),
        });
        await seedEvent(author, {
          createdAt: hoursAgo(10),
          status: 'PENDING_REVIEW',
        });
        await seedEvent(author, { createdAt: hoursAgo(5), status: 'HIDDEN' });
        await seedEvent(author, { createdAt: hoursAgo(1), status: 'REJECTED' });
        await seedEvent(author, { createdAt: hoursAgo(25) });

        const response = await post(author, validEvent());

        expect(response.status).toBe(429);
        expect(response.body.retryAt).toBe(
          iso(new Date(oldest.createdAt.getTime() + DAY_MS)),
        );
        expect(await eventsOf(author)).toHaveLength(6);
      });

      it('does not count an evento created more than 24 hours ago, even if it was edited just now', async () => {
        const author = await createUser(prisma);
        for (const hours of [20, 10, 5, 1]) {
          await seedEvent(author, { createdAt: hoursAgo(hours) });
        }
        const edited = await seedEvent(author, { createdAt: hoursAgo(30) });
        await prisma.event.update({
          where: { id: edited.id },
          data: { place: 'Aula 8', updatedAt: new Date() },
        });

        await expectPublished(await post(author, validEvent()), author);
        expect(await eventsOf(author)).toHaveLength(6);
      });

      it('lets only one of 3 parallel eventos through when the account has 4 in the window', async () => {
        const author = await createUser(prisma);
        for (const hours of [20, 15, 10, 5]) {
          await seedEvent(author, { createdAt: hoursAgo(hours) });
        }

        const responses = await Promise.all(
          [1, 2, 3].map(() => post(author, validEvent())),
        );

        expect(responses.map(({ status }) => status).sort()).toEqual([
          201, 429, 429,
        ]);
        for (const refused of responses.filter((r) => r.status === 429)) {
          expect(refused.body.code).toBe('EVENT_LIMIT');
        }
        expect(await eventsOf(author)).toHaveLength(5);
      });
    });

    describe('duplicates', () => {
      it.each(['Taller de Git', 'Táller de GIT', '  TALLER   de git '])(
        'refuses «%s» when «taller de  git» is already published for that fecha, naming it',
        async (title) => {
          const author = await createUser(prisma);
          const startsAt = iso(inDays(9));
          const existing = await post(
            author,
            validEvent({ title: 'taller de  git', dates: [{ startsAt }] }),
          );
          expect(existing.status).toBe(201);

          const response = await post(
            author,
            validEvent({ title, dates: [{ startsAt }] }),
          );

          expect(response.status).toBe(409);
          expect(response.body).toMatchObject({
            code: 'DUPLICATE_EVENT',
            eventId: existing.body.event.id,
            message: 'Ya publicaste este evento para esa fecha',
          });
          expect(await eventsOf(author)).toHaveLength(1);
        },
      );

      it('lets only one of two identical parallel eventos through', async () => {
        const author = await createUser(prisma);
        const body = validEvent();

        const responses = await Promise.all([
          post(author, body),
          post(author, body),
        ]);

        expect(responses.map(({ status }) => status).sort()).toEqual([
          201, 409,
        ]);
        const created = responses.find(({ status }) => status === 201)!;
        const refused = responses.find(({ status }) => status === 409)!;
        expect(refused.body).toMatchObject({
          code: 'DUPLICATE_EVENT',
          eventId: created.body.event.id,
          message: 'Ya publicaste este evento para esa fecha',
        });
        expect(await eventsOf(author)).toHaveLength(1);
      });

      it.each(['PENDING_REVIEW', 'HIDDEN'] as const)(
        'refuses a duplicate of an evento in %s',
        async (status) => {
          const author = await createUser(prisma);
          const startsAt = inDays(9);
          const existing = await seedEvent(author, {
            title: 'Taller de Git',
            starts: [startsAt],
            status,
          });

          const response = await post(
            author,
            validEvent({
              title: 'Taller de Git',
              dates: [{ startsAt: iso(startsAt) }],
            }),
          );

          expect(response.status).toBe(409);
          expect(response.body).toMatchObject({
            code: 'DUPLICATE_EVENT',
            eventId: existing.id,
          });
          expect(await eventsOf(author)).toHaveLength(1);
        },
      );

      it('compares the earliest fecha of each evento, whatever the order they were sent in', async () => {
        const author = await createUser(prisma);
        const [first, second, third] = [inDays(5), inDays(8), inDays(12)];
        const existing = await seedEvent(author, {
          title: 'Taller de Git',
          starts: [second, first],
        });

        const response = await post(
          author,
          validEvent({
            title: 'Taller de Git',
            dates: [{ startsAt: iso(third) }, { startsAt: iso(first) }],
          }),
        );

        expect(response.status).toBe(409);
        expect(response.body.eventId).toBe(existing.id);
        expect(await eventsOf(author)).toHaveLength(1);
      });

      it('accepts the same title with a different first fecha', async () => {
        const author = await createUser(prisma);
        const [first, second] = [inDays(5), inDays(8)];
        await seedEvent(author, {
          title: 'Taller de Git',
          starts: [first, second],
        });

        await expectPublished(
          await post(
            author,
            validEvent({
              title: 'Taller de Git',
              dates: [{ startsAt: iso(second) }],
            }),
          ),
          author,
        );
        expect(await eventsOf(author)).toHaveLength(2);
      });

      it.each([
        ['deleted', { deletedAt: hoursAgo(2) }],
        ['rejected', { status: 'REJECTED' as const }],
        ['retirado', { status: 'REMOVED' as const }],
      ])(
        'accepts a duplicate of a %s evento',
        async (_case, seed: SeedOptions) => {
          const author = await createUser(prisma);
          const startsAt = inDays(9);
          await seedEvent(author, {
            title: 'Taller de Git',
            starts: [startsAt],
            ...seed,
          });

          const response = await post(
            author,
            validEvent({
              title: 'Taller de Git',
              dates: [{ startsAt: iso(startsAt) }],
            }),
          );

          await expectPublished(response, author);
          expect(await eventsOf(author)).toHaveLength(2);
        },
      );

      it('accepts the same evento from another account', async () => {
        const [other, author] = [
          await createUser(prisma),
          await createUser(prisma),
        ];
        const startsAt = inDays(9);
        await seedEvent(other, { title: 'Taller de Git', starts: [startsAt] });

        await expectPublished(
          await post(
            author,
            validEvent({
              title: 'Taller de Git',
              dates: [{ startsAt: iso(startsAt) }],
            }),
          ),
          author,
        );
      });
    });

    describe('order of the checks', () => {
      async function atLimit(author: E2eUser) {
        for (const hours of [20, 15, 10, 5, 1]) {
          await seedEvent(author, { createdAt: hoursAgo(hours) });
        }
      }

      it('reports an invalid evento before the limit', async () => {
        const author = await createUser(prisma);
        await atLimit(author);

        const response = await post(author, validEvent({ description: 'x' }));

        expect(response.status).toBe(400);
        expect(JSON.stringify(response.body.message)).toContain('description');
        expect(await eventsOf(author)).toHaveLength(5);
      });

      it('reports the limit before a duplicate', async () => {
        const author = await createUser(prisma);
        const startsAt = inDays(9);
        await seedEvent(author, {
          title: 'Taller de Git',
          starts: [startsAt],
          createdAt: hoursAgo(2),
        });
        for (const hours of [20, 15, 10, 5]) {
          await seedEvent(author, { createdAt: hoursAgo(hours) });
        }

        const response = await post(
          author,
          validEvent({
            title: 'Taller de Git',
            dates: [{ startsAt: iso(startsAt) }],
          }),
        );

        expect(response.status).toBe(429);
        expect(response.body.code).toBe('EVENT_LIMIT');
        expect(await eventsOf(author)).toHaveLength(5);
      });

      it('reports a duplicate before revisión previa', async () => {
        const author = await createUser(prisma, 'USER', {
          createdAt: new Date(),
        });
        const startsAt = inDays(9);
        const existing = await seedEvent(author, {
          title: 'Taller de Git',
          starts: [startsAt],
          status: 'PENDING_REVIEW',
        });

        const response = await post(
          author,
          validEvent({
            title: 'Taller de Git',
            dates: [{ startsAt: iso(startsAt) }],
          }),
        );

        expect(response.status).toBe(409);
        expect(response.body.eventId).toBe(existing.id);
        expect(await eventsOf(author)).toHaveLength(1);
        expect(
          await prisma.moderationCase.count({
            where: { targetAuthorId: author.id },
          }),
        ).toBe(0);
      });

      const flyerFecha = inDays(9);

      it.each([
        ['at the limit', 429, atLimit],
        [
          'with a duplicate',
          409,
          async (author: E2eUser) => {
            await seedEvent(author, {
              title: 'Hackatón de flyers',
              starts: [flyerFecha],
            });
          },
        ],
      ])(
        'stores no flyer when a multipart evento is refused %s',
        async (_case, status, setup) => {
          const author = await createUser(prisma);
          flyerAuthors.push(author);
          await setup(author);
          const before = await eventsOf(author);
          const flyer = await sharp({
            create: { width: 800, height: 600, channels: 3, background: 'red' },
          })
            .jpeg()
            .toBuffer();
          const filesBefore = await storedFiles();

          const response = await request(app.getHttpServer())
            .post('/api/v1/events')
            .set('Authorization', bearer(app, author))
            .field(
              'payload',
              JSON.stringify(
                validEvent({
                  title: 'Hackatón de flyers',
                  dates: [{ startsAt: iso(flyerFecha) }],
                }),
              ),
            )
            .attach('images', flyer, {
              filename: 'flyer.jpg',
              contentType: 'image/jpeg',
            });

          expect(response.status).toBe(status);
          expect(await storedFiles()).toEqual(filesBefore);
          expect(await eventsOf(author)).toHaveLength(before.length);
          expect(
            await prisma.eventImage.count({
              where: { event: { authorId: author.id } },
            }),
          ).toBe(0);
        },
      );
    });
  });

  describe('Revisión previa for eventos', () => {
    describe('shared conditions', () => {
      it('holds the evento of an account younger than 7 days', async () => {
        const author = await createUser(prisma, 'USER', {
          createdAt: daysAgo(2),
        });

        await expectPendingReview(
          await post(author, validEvent()),
          author,
          'NEW_ACCOUNT',
        );
      });

      it('holds the evento of an account that has not verified its email', async () => {
        const author = await createUser(prisma, 'USER', {
          emailVerified: false,
        });

        await expectPendingReview(
          await post(author, validEvent()),
          author,
          'UNVERIFIED_EMAIL',
        );
      });

      it('holds the evento of an account with a reseña retirada 10 days ago', async () => {
        const author = await createUser(prisma);
        const subject = await createSubject(prisma);
        await prisma.courseReview.create({
          data: {
            userId: author.id,
            subjectId: subject.id,
            recommendation: 4,
            publicationStatus: 'REMOVED',
            statusChangedAt: daysAgo(10),
          },
        });

        await expectPendingReview(
          await post(author, validEvent()),
          author,
          'RECENT_REMOVAL',
        );
      });

      it.each([
        ['still listed', null],
        ['deleted afterwards', hoursAgo(1)],
      ])(
        'holds the evento of an account with an evento retirado 10 days ago, %s',
        async (_case, deletedAt) => {
          const author = await createUser(prisma);
          await seedRetiredEvent(author, daysAgo(10), { deletedAt });

          await expectPendingReview(
            await post(author, validEvent()),
            author,
            'RECENT_REMOVAL',
          );
        },
      );

      it('publishes when the only retiro is older than 90 days', async () => {
        const author = await createUser(prisma);
        await seedRetiredEvent(author, daysAgo(91));

        await expectPublished(await post(author, validEvent()), author);
      });

      it('publishes when the recent retiro of an evento was undone', async () => {
        const author = await createUser(prisma);
        await seedRetiredEvent(author, daysAgo(10), { restored: true });

        await expectPublished(await post(author, validEvent()), author);
      });

      it('holds a new material, reseña or experiencia of an account with an evento retirado 10 days ago', async () => {
        const author = await createUser(prisma);
        await seedRetiredEvent(author, daysAgo(10));

        await expect(
          app.get(PublicationPolicy).priorReviewFor(author.id),
        ).resolves.toBe('RECENT_REMOVAL');
      });
    });

    describe('eventos retirados', () => {
      it('holds the evento of an account with 2 eventos retirados', async () => {
        const author = await createUser(prisma);
        await seedRetiredEvent(author, daysAgo(120));
        await seedRetiredEvent(author, daysAgo(100), {
          deletedAt: daysAgo(99),
        });

        await expectPendingReview(
          await post(author, validEvent()),
          author,
          'REPEATED_EVENT_REMOVALS',
        );
      });

      it('publishes for an account with a single evento retirado long ago', async () => {
        const author = await createUser(prisma);
        await seedRetiredEvent(author, daysAgo(120));

        await expectPublished(await post(author, validEvent()), author);
      });
    });

    describe('shortened links', () => {
      it('holds an evento whose registration link is https://bit.ly/abc', async () => {
        const author = await createUser(prisma);

        await expectPendingReview(
          await post(
            author,
            validEvent({ registrationUrl: 'https://bit.ly/abc' }),
          ),
          author,
          'URL_SHORTENER',
        );
      });

      it('holds an evento whose online link goes through a shortener subdomain', async () => {
        const author = await createUser(prisma);

        await expectPendingReview(
          await post(
            author,
            validEvent({
              modality: 'HYBRID',
              onlineUrl: 'https://www.tinyurl.com/charla',
            }),
          ),
          author,
          'URL_SHORTENER',
        );
      });

      it('publishes a link on a host that only starts like a shortener', async () => {
        const author = await createUser(prisma);

        const row = await expectPublished(
          await post(
            author,
            validEvent({ registrationUrl: 'https://bit.ly.example.com/abc' }),
          ),
          author,
        );
        expect(row.registrationUrl).toBe('https://bit.ly.example.com/abc');
      });
    });

    describe('when several reasons apply', () => {
      const shortened = { registrationUrl: 'https://cutt.ly/taller' };

      it('names the shared reason first', async () => {
        const author = await createUser(prisma, 'USER', {
          createdAt: daysAgo(1),
        });
        await seedRetiredEvent(author, daysAgo(120));
        await seedRetiredEvent(author, daysAgo(100));

        await expectPendingReview(
          await post(author, validEvent(shortened)),
          author,
          'NEW_ACCOUNT',
        );
      });

      it('names a recent retiro before the eventos retirados', async () => {
        const author = await createUser(prisma);
        await seedRetiredEvent(author, daysAgo(120));
        await seedRetiredEvent(author, daysAgo(10));

        await expectPendingReview(
          await post(author, validEvent(shortened)),
          author,
          'RECENT_REMOVAL',
        );
      });

      it('names the eventos retirados before the shortened link', async () => {
        const author = await createUser(prisma);
        await seedRetiredEvent(author, daysAgo(120));
        await seedRetiredEvent(author, daysAgo(100));

        await expectPendingReview(
          await post(author, validEvent(shortened)),
          author,
          'REPEATED_EVENT_REMOVALS',
        );
      });
    });
  });
});
