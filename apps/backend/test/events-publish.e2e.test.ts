import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { FI_UNJU_FACULTY_ID } from '../src/modules/institutions/institutions.constants';
import type { PrismaService } from '../src/prisma/prisma.service';
import {
  bearer,
  createE2eApp,
  createUser,
  type E2eUser,
} from './support/e2e-app';

const DAY_MS = 24 * 3_600_000;
const inDays = (days: number) => new Date(Date.now() + days * DAY_MS);
const iso = (date: Date) => date.toISOString();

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

/**
 * `POST /events` (openspec events/publishing «What an evento holds», «An evento
 * is always signed» and «Publishing an evento»). Each probe publishes as a fresh
 * account, so what it persisted is exactly that account's eventos.
 */
describe('POST /events (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
  });

  afterAll(async () => {
    await app.close();
  });

  async function publish(
    body: Record<string, unknown>,
    author: E2eUser | null = null,
  ) {
    const account = author ?? (await createUser(prisma));
    const response = await request(app.getHttpServer())
      .post('/api/v1/events')
      .set('Authorization', bearer(app, account))
      .send(body);
    const stored = await prisma.event.findMany({
      where: { authorId: account.id },
      include: { dates: { orderBy: { startsAt: 'asc' } } },
    });
    return { response, stored, author: account };
  }

  async function expectRefused(
    body: Record<string, unknown>,
    mentions: string | string[],
  ) {
    const { response, stored } = await publish(body);
    expect(response.status).toBe(400);
    const message = JSON.stringify(response.body.message);
    for (const text of [mentions].flat()) expect(message).toContain(text);
    expect(stored).toHaveLength(0);
    return response;
  }

  async function expectRefusedSaying(
    body: Record<string, unknown>,
    message: string,
  ) {
    const response = await expectRefused(body, message);
    expect(response.body).toMatchObject({
      statusCode: 400,
      error: 'Bad Request',
      message: expect.arrayContaining([message]),
    });
  }

  async function expectPublished(body: Record<string, unknown>) {
    const result = await publish(body);
    expect(result.response.status).toBe(201);
    expect(result.response.body).toMatchObject({
      outcome: 'PUBLISHED',
      reason: null,
      event: { status: 'PUBLISHED' },
    });
    expect(result.stored).toHaveLength(1);
    return {
      ...result,
      event: result.response.body.event,
      row: result.stored[0],
    };
  }

  describe('Publishing an evento', () => {
    it('publishes a valid presencial Taller at FI for one fecha next week', async () => {
      const startsAt = iso(inDays(7));
      const body = validEvent({
        title: 'Taller de  Git Ávanzado',
        dates: [{ startsAt }],
      });

      const { event, row, author } = await expectPublished(body);

      expect(event).toMatchObject({
        id: row.id,
        authorId: author.id,
        facultyId: FI_UNJU_FACULTY_ID,
        title: 'Taller de  Git Ávanzado',
        description: DESCRIPTION,
        category: 'WORKSHOP',
        audience: 'UNIVERSITY',
        modality: 'IN_PERSON',
        place: 'Aula 15',
        onlineUrl: null,
        registrationUrl: null,
        capacity: null,
        isFree: false,
        priceNote: null,
        status: 'PUBLISHED',
        interestCount: 0,
        dates: [{ startsAt, endsAt: null }],
      });
      expect(row).toMatchObject({
        authorId: author.id,
        status: 'PUBLISHED',
        normalizedTitle: 'taller de git avanzado',
        reviewReason: null,
        deletedAt: null,
      });
      expect(row.dates.map((d) => iso(d.startsAt))).toEqual([startsAt]);
    });

    it('stores every optional field it is given', async () => {
      const startsAt = iso(inDays(10));
      const endsAt = iso(new Date(inDays(10).getTime() + 2 * 3_600_000));

      const { event, row } = await expectPublished(
        validEvent({
          modality: 'HYBRID',
          onlineUrl: 'https://meet.example.com/taller',
          registrationUrl: 'https://forms.example.com/x',
          capacity: 40,
          isFree: false,
          priceNote: 'Bono contribución de $2000',
          dates: [{ startsAt, endsAt }],
        }),
      );

      expect(event).toMatchObject({
        modality: 'HYBRID',
        onlineUrl: 'https://meet.example.com/taller',
        registrationUrl: 'https://forms.example.com/x',
        capacity: 40,
        priceNote: 'Bono contribución de $2000',
        dates: [{ startsAt, endsAt }],
      });
      expect(row).toMatchObject({
        onlineUrl: 'https://meet.example.com/taller',
        registrationUrl: 'https://forms.example.com/x',
        capacity: 40,
        priceNote: 'Bono contribución de $2000',
      });
      expect(iso(row.dates[0].endsAt!)).toBe(endsAt);
    });

    it('stores a gratis evento', async () => {
      const { event, row } = await expectPublished(
        validEvent({ isFree: true }),
      );

      expect(event.isFree).toBe(true);
      expect(row.isFree).toBe(true);
    });

    it('stores a time entered with the Jujuy offset as that instant', async () => {
      const year = new Date().getUTCFullYear() + 1;
      const { event, row } = await expectPublished(
        validEvent({
          dates: [{ startsAt: `${year}-01-10T17:30:00-03:00` }],
        }),
      );

      expect(event.dates[0].startsAt).toBe(`${year}-01-10T20:30:00.000Z`);
      expect(iso(row.dates[0].startsAt)).toBe(`${year}-01-10T20:30:00.000Z`);
    });

    it('refuses a time without a zone, so it never depends on the server clock', async () => {
      const year = new Date().getUTCFullYear() + 1;

      await expectRefusedSaying(
        validEvent({ dates: [{ startsAt: `${year}-01-10T17:30:00` }] }),
        'dates.0.startsAt: indicá la fecha y hora con su zona horaria (por ejemplo -03:00)',
      );
    });

    it('refuses an end without a zone', async () => {
      const year = new Date().getUTCFullYear() + 1;

      await expectRefusedSaying(
        validEvent({
          dates: [
            {
              startsAt: `${year}-01-10T17:30:00-03:00`,
              endsAt: `${year}-01-10T19:30:00`,
            },
          ],
        }),
        'dates.0.endsAt: indicá la fecha y hora con su zona horaria (por ejemplo -03:00)',
      );
    });

    it.each([
      ['a week date', (year: number) => `${year}-W02-6T10:00:00Z`],
      ['an ordinal date', (year: number) => `${year}-010T10:00:00Z`],
    ])(
      'refuses a fecha written as %s, which is not a calendar date',
      async (_case, written) => {
        const year = new Date().getUTCFullYear() + 1;

        await expectRefusedSaying(
          validEvent({ dates: [{ startsAt: written(year) }] }),
          'dates.0.startsAt: indicá la fecha y hora con su zona horaria (por ejemplo -03:00)',
        );
        await expectRefusedSaying(
          validEvent({
            dates: [
              {
                startsAt: `${year}-01-10T09:00:00Z`,
                endsAt: written(year),
              },
            ],
          }),
          'dates.0.endsAt: indicá la fecha y hora con su zona horaria (por ejemplo -03:00)',
        );
      },
    );

    it.each([
      ['missing', undefined],
      ['unchecked', false],
      ['sent as the text "false"', 'false'],
      ['sent as the text "true"', 'true'],
      ['sent as a number', 1],
    ])('refuses it with the confirmation %s', async (_case, confirmed) => {
      await expectRefusedSaying(
        validEvent({ confirmed }),
        'confirmed: confirmá que es un evento real y relacionado con la vida universitaria',
      );
    });

    it.each([
      ['the text "false"', 'false'],
      ['the text "true"', 'true'],
      ['a number', 1],
    ])('refuses gratis sent as %s, storing nothing', async (_case, isFree) => {
      await expectRefusedSaying(
        validEvent({ isFree }),
        'isFree must be a boolean value',
      );
    });

    it('publishes the same evento sent as multipart without images', async () => {
      const startsAt = iso(inDays(7));
      const body = validEvent({ dates: [{ startsAt }] });
      const author = await createUser(prisma);

      const response = await request(app.getHttpServer())
        .post('/api/v1/events')
        .set('Authorization', bearer(app, author))
        .field('payload', JSON.stringify(body));

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        outcome: 'PUBLISHED',
        reason: null,
        event: {
          authorId: author.id,
          title: body.title,
          place: 'Aula 15',
          isFree: false,
          status: 'PUBLISHED',
          dates: [{ startsAt, endsAt: null }],
          images: [],
        },
      });
      const stored = await prisma.event.findMany({
        where: { authorId: author.id },
        include: { images: true },
      });
      expect(stored).toHaveLength(1);
      expect(stored[0].images).toEqual([]);

      const asJson = await publish(body);
      const comparable = ({
        event: {
          id: _id,
          authorId: _authorId,
          createdAt: _createdAt,
          updatedAt: _updatedAt,
          dates,
          ...event
        },
        ...rest
      }: {
        event: Record<string, unknown> & { dates: { id: string }[] };
      }) => ({
        ...rest,
        event: { ...event, dates: dates.map(({ id: _id, ...d }) => d) },
      });
      expect(asJson.response.status).toBe(201);
      expect(comparable(response.body)).toEqual(
        comparable(asJson.response.body),
      );
    });

    it('refuses a silenced account, saying until when', async () => {
      const silenced = await createUser(prisma, 'USER', {
        isMuted: true,
        mutedUntil: inDays(3),
      });

      const { response, stored } = await publish(validEvent(), silenced);

      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({
        code: 'ACCOUNT_MUTED',
        until: expect.any(String),
      });
      expect(response.body.message).toContain('silenciado hasta');
      expect(stored).toHaveLength(0);
    });

    it('refuses a suspended account', async () => {
      const suspended = await createUser(prisma, 'USER', {
        isBanned: true,
        bannedUntil: null,
      });

      const { response, stored } = await publish(validEvent(), suspended);

      expect(response.status).toBe(403);
      expect(response.body.code).toBe('ACCOUNT_SUSPENDED');
      expect(stored).toHaveLength(0);
    });

    it('refuses a signed-out request', async () => {
      const body = validEvent();

      const response = await request(app.getHttpServer())
        .post('/api/v1/events')
        .send(body);

      expect(response.status).toBe(401);
      expect(await prisma.event.count({ where: { title: body.title } })).toBe(
        0,
      );
    });
  });

  describe('An evento is always signed', () => {
    it('publishes under the account that sends it', async () => {
      const { event, row, author } = await expectPublished(validEvent());

      expect(event.authorId).toBe(author.id);
      expect(row.authorId).toBe(author.id);
    });

    it.each([
      ['organizerName', 'Centro de Estudiantes'],
      ['isAnonymous', true],
      ['authorId', randomUUID()],
    ])('refuses a %s field', async (field, value) => {
      await expectRefused(validEvent({ [field]: value }), field);
    });
  });

  describe('What an evento holds', () => {
    describe('title', () => {
      it.each([5, 120])('accepts %i characters', async (length) => {
        const title = `T${randomUUID().slice(0, 4)}`.padEnd(length, 'x');

        const { event, row } = await expectPublished(validEvent({ title }));

        expect(event.title).toBe(title);
        expect(row.title).toBe(title);
      });

      it.each([
        ['4 characters', 'Tall'],
        ['121 characters', 'x'.repeat(121)],
        ['4 characters once trimmed', '   Tall   '],
        ['no title', undefined],
      ])('refuses %s', async (_case, title) => {
        await expectRefused(validEvent({ title }), 'title');
      });
    });

    describe('description', () => {
      it.each([20, 2000])('accepts %i characters', async (length) => {
        const description = 'd'.repeat(length);

        const { row } = await expectPublished(validEvent({ description }));

        expect(row.description).toBe(description);
      });

      it.each([
        ['19 characters', 'd'.repeat(19)],
        ['2001 characters', 'd'.repeat(2001)],
        ['no description', undefined],
      ])('refuses %s', async (_case, description) => {
        await expectRefused(validEvent({ description }), 'description');
      });
    });

    it.each([
      'COMPETITION',
      'WORKSHOP',
      'TALK',
      'INSTITUTIONAL',
      'STUDENT_CENTER',
      'SPORTS_CULTURE',
      'GROUP_TUTORING',
    ])('accepts the tipo %s', async (category) => {
      const { row } = await expectPublished(validEvent({ category }));

      expect(row.category).toBe(category);
    });

    it.each([
      ['no tipo', undefined],
      ['an unknown tipo', 'PARTY'],
      ['two tipos', ['TALK', 'WORKSHOP']],
    ])('refuses %s', async (_case, category) => {
      await expectRefused(validEvent({ category }), 'category');
    });

    it.each([
      ['no facultad', undefined],
      ['a facultad that is not an id', 'FI'],
      ['a facultad that does not exist', randomUUID()],
    ])('refuses %s', async (_case, facultyId) => {
      await expectRefused(validEvent({ facultyId }), 'facultyId');
    });

    it.each(['FACULTY', 'UNIVERSITY', 'OPEN'])(
      'accepts the audiencia %s',
      async (audience) => {
        const { row } = await expectPublished(validEvent({ audience }));

        expect(row.audience).toBe(audience);
      },
    );

    it.each([
      ['audience', undefined],
      ['audience', 'EVERYONE'],
      ['modality', undefined],
      ['modality', 'REMOTE'],
    ])('refuses %s set to %s', async (field, value) => {
      await expectRefused(validEvent({ [field]: value }), field);
    });

    describe('place', () => {
      it.each([
        ['presencial', 'IN_PERSON', undefined],
        ['presencial', 'IN_PERSON', '   '],
        ['presencial y virtual', 'HYBRID', undefined],
      ])(
        'refuses a %s evento without a place',
        async (_case, modality, place) => {
          await expectRefused(validEvent({ modality, place }), 'place');
        },
      );

      it('accepts a virtual evento without a place', async () => {
        const { event, row } = await expectPublished(
          validEvent({
            modality: 'VIRTUAL',
            place: undefined,
            onlineUrl: 'https://meet.example.com/charla',
          }),
        );

        expect(event).toMatchObject({ modality: 'VIRTUAL', place: null });
        expect(row).toMatchObject({ modality: 'VIRTUAL', place: null });
      });

      it('accepts a place of 200 characters', async () => {
        const place = 'p'.repeat(200);

        const { event, row } = await expectPublished(validEvent({ place }));

        expect(event.place).toBe(place);
        expect(row.place).toBe(place);
      });

      it('refuses a place over 200 characters', async () => {
        await expectRefusedSaying(
          validEvent({ place: 'p'.repeat(201) }),
          'place must be shorter than or equal to 200 characters',
        );
      });
    });

    describe('links', () => {
      it.each([
        ['registrationUrl', 'http://forms.example.com/x'],
        ['onlineUrl', 'http://meet.example.com/x'],
        ['registrationUrl', 'ftp://forms.example.com/x'],
        ['registrationUrl', 'forms.example.com/x'],
        ['onlineUrl', 'not a link'],
      ])(
        'refuses %s %s, saying links must start with https://',
        async (field, url) => {
          await expectRefused(validEvent({ [field]: url }), [
            field,
            'https://',
          ]);
        },
      );
    });

    describe('cupo and price', () => {
      it.each([0, 1.5, 2_147_483_648, -5, -2.5, 3_000_000_000])(
        '«Cupo too large»: refuses a cupo of %d, giving the range in Spanish',
        async (capacity) => {
          const response = await expectRefused(validEvent({ capacity }), []);
          expect(response.body.message).toEqual([
            'capacity: el cupo tiene que ser un número entero de 1 a 2147483647',
          ]);
        },
      );

      it.each([1, 2_147_483_647])('accepts a cupo of %d', async (capacity) => {
        const { row } = await expectPublished(validEvent({ capacity }));

        expect(row.capacity).toBe(capacity);
      });

      it('accepts a price note of 80 characters and refuses 81', async () => {
        const { row } = await expectPublished(
          validEvent({ priceNote: 'p'.repeat(80) }),
        );
        expect(row.priceNote).toBe('p'.repeat(80));

        await expectRefused(
          validEvent({ priceNote: 'p'.repeat(81) }),
          'priceNote',
        );
      });

      it('«Gratis with a price note»: refuses a gratis evento with a price note, storing nothing', async () => {
        await expectRefusedSaying(
          validEvent({ isFree: true, priceNote: '$500' }),
          'priceNote: un evento gratis no lleva precio',
        );
      });

      it('keeps a price note on an evento that is not gratis', async () => {
        const { row } = await expectPublished(
          validEvent({ isFree: false, priceNote: '$500' }),
        );
        expect(row).toMatchObject({ isFree: false, priceNote: '$500' });
      });
    });

    describe('fechas', () => {
      const fechas = (count: number) =>
        Array.from({ length: count }, (_, i) => ({
          startsAt: iso(inDays(7 + i)),
        }));

      it('accepts 10 fechas and stores them all', async () => {
        const dates = fechas(10);

        const { event, row } = await expectPublished(validEvent({ dates }));

        expect(
          (event as { dates: { startsAt: string }[] }).dates.map(
            (d: { startsAt: string }) => d.startsAt,
          ),
        ).toEqual(dates.map((d) => d.startsAt));
        expect(row.dates.map((d) => iso(d.startsAt))).toEqual(
          dates.map((d) => d.startsAt),
        );
      });

      it('refuses 11 fechas, saying the limit is 10', async () => {
        await expectRefused(validEvent({ dates: fechas(11) }), ['dates', '10']);
      });

      it.each([
        ['no fechas', []],
        ['no list of fechas', undefined],
        ['fechas that are not a list', { startsAt: iso(inDays(7)) }],
      ])('refuses %s', async (_case, dates) => {
        await expectRefused(validEvent({ dates }), 'dates');
      });

      it('refuses a fecha that started yesterday, naming it', async () => {
        await expectRefused(
          validEvent({ dates: [{ startsAt: iso(inDays(-1)) }] }),
          'dates.0.startsAt',
        );
      });

      it('names the second fecha when only that one is in the past', async () => {
        const response = await expectRefused(
          validEvent({
            dates: [
              { startsAt: iso(inDays(7)) },
              { startsAt: iso(inDays(-1)) },
            ],
          }),
          'dates.1.startsAt',
        );

        expect(JSON.stringify(response.body.message)).not.toContain('dates.0');
      });

      it('accepts a fecha just under a year away and refuses one just over', async () => {
        await expectPublished(
          validEvent({ dates: [{ startsAt: iso(inDays(364)) }] }),
        );

        await expectRefused(
          validEvent({ dates: [{ startsAt: iso(inDays(366)) }] }),
          'dates.0.startsAt',
        );
      });

      it.each([
        ['before', -3_600_000],
        ['equal to', 0],
      ])('refuses an end %s the start', async (_case, offsetMs) => {
        const start = inDays(7);

        await expectRefused(
          validEvent({
            dates: [
              {
                startsAt: iso(start),
                endsAt: iso(new Date(start.getTime() + offsetMs)),
              },
            ],
          }),
          'dates.0.endsAt',
        );
      });

      it('accepts a fecha that lasts exactly 7 days', async () => {
        const start = inDays(7);

        await expectPublished(
          validEvent({
            dates: [
              {
                startsAt: iso(start),
                endsAt: iso(new Date(start.getTime() + 7 * DAY_MS)),
              },
            ],
          }),
        );
      });

      it('refuses a fecha that lasts 7 days and 1 minute', async () => {
        const start = inDays(7);

        await expectRefusedSaying(
          validEvent({
            dates: [
              {
                startsAt: iso(start),
                endsAt: iso(new Date(start.getTime() + 7 * DAY_MS + 60_000)),
              },
            ],
          }),
          'dates.0.endsAt: una fecha puede durar como máximo 7 días',
        );
      });

      it.each([
        ['an end', 'endsAt'],
        ['a start', 'startsAt'],
      ])(
        'refuses a fecha with %s that is not a time, saying only that',
        async (_case, field) => {
          const year = new Date().getUTCFullYear() + 1;
          const valid = {
            startsAt: `${year}-01-10T17:30:00-03:00`,
            endsAt: `${year}-01-10T19:30:00-03:00`,
          };

          for (const malformed of [`${year}-01-10T25:99:00-03:00`, 'mañana']) {
            const response = await expectRefused(
              validEvent({ dates: [{ ...valid, [field]: malformed }] }),
              `dates.0.${field}: indicá la fecha y hora con su zona horaria (por ejemplo -03:00)`,
            );

            const message = JSON.stringify(response.body.message);
            expect(message).not.toContain('después del inicio');
            expect(message).not.toContain('7 días');
          }
        },
      );

      it.each([
        ['a start that is not a date', { startsAt: 'mañana' }],
        ['no start', { endsAt: iso(inDays(7)) }],
      ])('refuses %s', async (_case, fecha) => {
        await expectRefused(validEvent({ dates: [fecha] }), 'dates.0.startsAt');
      });
    });
  });
});
