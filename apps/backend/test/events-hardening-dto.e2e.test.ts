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

function validEvent(overrides: Record<string, unknown> = {}) {
  return {
    title: `Taller de Git ${randomUUID().slice(0, 8)}`,
    description:
      'Un taller práctico para aprender ramas, merges y pull requests con Git.',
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
 * The body rules an edit shares with publishing (openspec events/publishing
 * «What an evento holds» and «Editing an evento»): a gratis evento has no price
 * note, and the booleans take only JSON `true` or `false`.
 */
describe('PATCH /events/:id body rules (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
  });

  afterAll(async () => {
    await app.close();
  });

  const api = () => request(app.getHttpServer());

  /** A published evento of a fresh author, through the API. */
  async function published(body = validEvent()) {
    const author = await createUser(prisma);
    const response = await api()
      .post('/api/v1/events')
      .set('Authorization', bearer(app, author))
      .send(body);
    expect(response.status).toBe(201);
    return { author, id: response.body.event.id as string, body };
  }

  const patch = (author: E2eUser, id: string, body: object) =>
    api()
      .patch(`/api/v1/events/${id}`)
      .set('Authorization', bearer(app, author))
      .send(body);

  const stored = (id: string) =>
    prisma.event.findUniqueOrThrow({
      where: { id },
      select: { title: true, isFree: true, priceNote: true, updatedAt: true },
    });

  async function expectEditRefused(edit: object, message: string) {
    const { author, id } = await published(
      validEvent({ isFree: false, priceNote: '$300' }),
    );
    const before = await stored(id);

    const response = await patch(author, id, edit);

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      statusCode: 400,
      error: 'Bad Request',
      message: expect.arrayContaining([message]),
    });
    expect(await stored(id)).toEqual(before);
  }

  it('«Gratis with a price note»: refuses an edit that makes the evento gratis with a price note, changing nothing', async () => {
    await expectEditRefused(
      validEvent({ isFree: true, priceNote: '$500' }),
      'priceNote: un evento gratis no lleva precio',
    );
  });

  it('applies an edit to gratis without a price note', async () => {
    const { author, id } = await published(
      validEvent({ isFree: false, priceNote: '$300' }),
    );

    const response = await patch(author, id, validEvent({ isFree: true }));

    expect(response.status).toBe(200);
    expect(await stored(id)).toMatchObject({ isFree: true, priceNote: null });
  });

  it.each([
    ['the text "false"', 'false'],
    ['the text "true"', 'true'],
    ['a number', 1],
  ])(
    'refuses removeImages sent as %s, changing nothing',
    async (_case, removeImages) => {
      await expectEditRefused(
        validEvent({ removeImages }),
        'removeImages must be a boolean value',
      );
    },
  );

  it.each([
    ['the text "false"', 'false'],
    ['the text "true"', 'true'],
    ['a number', 1],
  ])('refuses gratis sent as %s, changing nothing', async (_case, isFree) => {
    await expectEditRefused(
      validEvent({ isFree }),
      'isFree must be a boolean value',
    );
  });

  it.each([
    ['the text "true"', 'true'],
    ['a number', 1],
  ])(
    'refuses the confirmation sent as %s, changing nothing',
    async (_case, confirmed) => {
      await expectEditRefused(
        validEvent({ confirmed }),
        'confirmed: confirmá que es un evento real y relacionado con la vida universitaria',
      );
    },
  );

  it('accepts removeImages: false and keeps the evento as edited', async () => {
    const { author, id } = await published();
    const title = `Charla de Rust ${randomUUID().slice(0, 8)}`;

    const response = await patch(
      author,
      id,
      validEvent({ title, removeImages: false }),
    );

    expect(response.status).toBe(200);
    expect(await stored(id)).toMatchObject({ title });
  });

  it.each([
    ['missing', undefined],
    ['the text "true"', 'true'],
    ['a number', 1],
  ])(
    'answers only the Spanish confirmation message with confirmed %s',
    async (_case, confirmed) => {
      const author = await createUser(prisma);

      const response = await api()
        .post('/api/v1/events')
        .set('Authorization', bearer(app, author))
        .send(validEvent({ confirmed }));

      expect(response.status).toBe(400);
      expect(response.body.message).toEqual([
        'confirmed: confirmá que es un evento real y relacionado con la vida universitaria',
      ]);
    },
  );
});
