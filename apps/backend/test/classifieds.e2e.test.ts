import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import * as sharpModule from 'sharp';
import request, { type Test } from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FI_UNJU_FACULTY_ID } from '../src/modules/institutions/institutions.constants';
import type { PrismaService } from '../src/prisma/prisma.service';
import { eventFixtures } from './fixtures/events';
import {
  bearer,
  createE2eApp,
  createUser,
  type E2eUser,
} from './support/e2e-app';

const sharp = sharpModule.default ?? sharpModule;
const url = '/api/v1/classifieds';
const sale = {
  facultyId: FI_UNJU_FACULTY_ID,
  intent: 'SELL',
  title: 'Calculadora científica en buen estado',
  description: 'La usé en primer año y todavía funciona bien.',
  category: 'CALCULATORS',
  condition: 'Como nueva',
  priceMode: 'FIXED',
  price: 12000,
  contactMethod: 'EMAIL',
  contactValue: 'test-contact@example.com',
  confirmed: true,
};

describe('Clasificados publishing', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
  });

  afterAll(async () => {
    await app?.close();
  });

  const http = () => request(app.getHttpServer());
  const post = (author: E2eUser, data: Record<string, unknown> = sale) =>
    http().post(url).set('Authorization', bearer(app, author)).send(data);

  it('publishes a signed sale without exposing the contact or awarding points', async () => {
    const author = await createUser(prisma);
    const response = await post(author).expect(201);
    expect(response.body).toMatchObject({
      authorId: author.id,
      status: 'PUBLISHED',
    });
    expect(JSON.stringify(response.body)).not.toContain(sale.contactValue);
    expect(
      await prisma.pointTransaction.count({ where: { userId: author.id } }),
    ).toBe(0);
  });

  it('validates each intent and boolean confirmation without accepting irrelevant data', async () => {
    const author = await createUser(prisma);
    const subject = await prisma.subject.create({
      data: { facultyId: sale.facultyId, name: 'Análisis Matemático' },
    });
    const { condition, priceMode, price, category, ...common } = sale;
    await post(author, { ...common, intent: 'SEEK_ITEM', category }).expect(
      201,
    );
    for (const intent of ['OFFER_TUTORING', 'SEEK_TUTORING']) {
      await post(author, {
        ...common,
        intent,
        category,
        subjectIds: [subject.id],
      }).expect(400);
      await post(author, {
        ...common,
        intent,
        subjectIds: [subject.id],
        modality: 'VIRTUAL',
      }).expect(201);
    }
    await post(author, {
      ...sale,
      condition,
      priceMode,
      price,
      confirmed: 'true',
    }).expect(400);
  });

  it('blocks equivalent concurrent titles', async () => {
    const author = await createUser(prisma);
    const responses = await Promise.all([
      post(author),
      post(author, {
        ...sale,
        title: '  calculadora cientifica en   buen Estado  ',
      }),
    ]);
    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
  });

  it('enforces the five-notice daily quota before decoding photos', async () => {
    const author = await createUser(prisma);
    for (let index = 1; index <= 5; index++) {
      await post(author, {
        ...sale,
        title: `Calculadora número ${index}`,
      }).expect(201);
    }
    await http()
      .post(url)
      .set('Authorization', bearer(app, author))
      .field(
        'payload',
        JSON.stringify({ ...sale, title: 'Calculadora número seis' }),
      )
      .attach('images', Buffer.from('no es una foto'), 'foto.png')
      .expect(429)
      .expect(({ body }) => {
        expect(body.message).toBe(
          'Llegaste al límite de cinco avisos en 24 horas.',
        );
      });
  });

  it('rate limits repeated multipart create and edit requests per account', async () => {
    const author = await createUser(prisma);
    const other = await createUser(prisma);
    const editUrl = `${url}/${randomUUID()}`;
    const upload = (req: Test, actor: E2eUser) =>
      req
        .set('Authorization', bearer(app, actor))
        .field('payload', '{}')
        .attach('images', Buffer.from('no es una foto'), 'foto.png');
    for (const attempt of [
      () => http().post(url),
      () => http().patch(editUrl),
    ]) {
      for (let index = 0; index < 6; index++) {
        await upload(attempt(), author).expect(400);
      }
      await upload(attempt(), author)
        .expect(429)
        .expect('Retry-After', /\d+/)
        .expect(({ body }) => expect(body.code).toBe('TOO_MANY_REQUESTS'));
      await upload(attempt(), other).expect(400);
    }
  });

  it('opens a prior review case for a shortened link and for a new account', async () => {
    const author = await createUser(prisma);
    const shortener = await post(author, {
      ...sale,
      description: 'Más información en https://bit.ly/un-ejemplo.',
    }).expect(201);
    expect(shortener.body).toMatchObject({
      status: 'PENDING_REVIEW',
      reviewReason: 'URL_SHORTENER',
    });
    expect(
      await prisma.moderationCase.findFirst({
        where: { classifiedId: shortener.body.id },
      }),
    ).toMatchObject({
      targetType: 'CLASSIFIED',
      kind: 'PRIOR_REVIEW',
      targetAuthorId: author.id,
    });
    const newAuthor = await createUser(prisma, 'USER', {
      createdAt: new Date(),
    });
    const pending = await post(newAuthor).expect(201);
    expect(pending.body).toMatchObject({
      status: 'PENDING_REVIEW',
      reviewReason: 'NEW_ACCOUNT',
    });
  });

  it('lets only the author renew an expired aviso without changing the moderation decision', async () => {
    const author = await createUser(prisma);
    const other = await createUser(prisma);
    const { body: notice } = await post(author).expect(201);
    const expiresAt = new Date(Date.now() - 60_000);
    await prisma.classifiedNotice.update({
      where: { id: notice.id },
      data: { expiresAt, status: 'REMOVED' },
    });
    const patch = (account: E2eUser, body: object) =>
      http()
        .patch(`${url}/${notice.id}/availability`)
        .set('Authorization', bearer(app, account))
        .send(body);
    for (const action of ['pause', 'renew', 'sell']) {
      await patch(other, { action }).expect(404);
    }
    const renewed = await patch(author, { action: 'renew' }).expect(200);
    expect(renewed.body).toMatchObject({
      status: 'REMOVED',
      availability: 'ACTIVE',
    });
    expect(new Date(renewed.body.expiresAt).getTime()).toBeGreaterThan(
      Date.now(),
    );
    await patch(author, { action: 'pause' })
      .expect(200)
      .expect(({ body }) => {
        expect(body.availability).toBe('PAUSED');
      });
    await patch(author, { action: 'sell' })
      .expect(200)
      .expect(({ body }) => {
        expect(body.availability).toBe('SOLD');
      });
    await http()
      .delete(`${url}/${notice.id}`)
      .set('Authorization', bearer(app, author))
      .expect(204);
    expect(
      (
        await prisma.classifiedNotice.findUniqueOrThrow({
          where: { id: notice.id },
        })
      ).deletedAt,
    ).toBeInstanceOf(Date);
  });

  it('protects the edit payload and recognizes shortened links in sale condition', async () => {
    const author = await createUser(prisma);
    const other = await createUser(prisma);
    const { body: notice } = await post(author, {
      ...sale,
      condition: 'Ver estado en https://bit.ly/un-ejemplo',
    }).expect(201);
    const path = `${url}/${notice.id}`;
    const ownerAuth = bearer(app, author);
    await http().get(`${path}/edit`).expect(401);
    await http()
      .get(`${path}/edit`)
      .set('Authorization', bearer(app, other))
      .expect(404);
    await http()
      .patch(path)
      .set('Authorization', bearer(app, other))
      .send(sale)
      .expect(404);
    await http()
      .get(`${path}/edit`)
      .set('Authorization', ownerAuth)
      .expect(200)
      .expect('Cache-Control', 'private, no-store')
      .expect(({ body }) => expect(body.contactValue).toBe(sale.contactValue));
    expect(notice).toMatchObject({
      status: 'PENDING_REVIEW',
      reviewReason: 'URL_SHORTENER',
    });
    await http()
      .get(`${url}/no-es-un-id`)
      .expect(400)
      .expect(({ body }) =>
        expect(body.message).toBe('El identificador no es válido.'),
      );
  });

  it('validates photos and withholds a known photo URL from the public when the aviso is unavailable', async () => {
    const author = await createUser(prisma);
    const staff = await createUser(prisma, 'MODERATOR');
    const outside = await createUser(
      prisma,
      'MODERATOR',
      {},
      { faculties: [] },
    );
    const picture = await sharp({
      create: { width: 12, height: 8, channels: 3, background: 'red' },
    })
      .png()
      .toBuffer();
    const upload = (bytes: Buffer) =>
      http()
        .post(url)
        .set('Authorization', bearer(app, author))
        .field('payload', JSON.stringify(sale))
        .attach('images', bytes, {
          filename: 'foto.png',
          contentType: 'image/png',
        });
    await upload(Buffer.from('no es una foto')).expect(400);
    expect(
      await prisma.classifiedNotice.count({ where: { authorId: author.id } }),
    ).toBe(0);
    const response = await upload(picture).expect(201);
    const photo = `${url}/${response.body.id}/photos/${response.body.photos[0].id}`;
    await http()
      .get(photo)
      .expect(200)
      .expect('Content-Type', /image\/webp/);
    await prisma.classifiedNotice.update({
      where: { id: response.body.id },
      data: { status: 'REMOVED' },
    });
    await http().get(photo).expect(404);
    await http()
      .get(photo)
      .set('Authorization', bearer(app, outside))
      .expect(404);
    await http()
      .get(photo)
      .set('Authorization', bearer(app, author))
      .expect(200);
    await http()
      .get(photo)
      .set('Authorization', bearer(app, staff))
      .expect(200);
    await prisma.classifiedNotice.update({
      where: { id: response.body.id },
      data: { status: 'PUBLISHED', expiresAt: new Date(0) },
    });
    await http().get(photo).expect(404);
  });

  it('reports a public aviso through the shared case system and shows it only in scope and to its author', async () => {
    const author = await createUser(prisma);
    const reporter = await createUser(prisma);
    const moderator = await createUser(prisma, 'MODERATOR');
    const outside = await createUser(
      prisma,
      'MODERATOR',
      {},
      { faculties: [] },
    );
    const { body: notice } = await post(author).expect(201);
    await http()
      .post('/api/v1/reports')
      .set('Authorization', bearer(app, reporter))
      .send({
        targetType: 'CLASSIFIED',
        targetId: notice.id,
        reason: 'DATOS_PERSONALES',
      })
      .expect(202);
    const row = await prisma.moderationCase.findFirstOrThrow({
      where: { classifiedId: notice.id },
    });
    const path = `/api/v1/moderation/cases/${row.id}`;
    await http()
      .get(path)
      .set('Authorization', bearer(app, outside))
      .expect(404);
    const detail = await http()
      .get(path)
      .set('Authorization', bearer(app, moderator))
      .expect(200);
    expect(JSON.stringify(detail.body)).toContain(sale.title);
    expect(JSON.stringify(detail.body)).not.toContain(sale.contactValue);
    const submissions = await http()
      .get('/api/v1/me/submissions')
      .set('Authorization', bearer(app, author))
      .expect(200);
    expect(submissions.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: notice.id,
          type: 'CLASSIFIED',
          status: 'HIDDEN',
        }),
      ]),
    );
    const decide = (actor: E2eUser) =>
      http()
        .post(`${path}/decision`)
        .set('Authorization', bearer(app, actor))
        .send({ decision: 'KEEP_VISIBLE' });
    await decide(outside).expect(404);
    await decide(moderator).expect(201);
    await http().get(`${url}/${notice.id}`).expect(200);

    const history = (viewer: E2eUser) =>
      http()
        .get('/api/v1/moderation/history')
        .set('Authorization', bearer(app, viewer))
        .query({ contentId: notice.id })
        .expect(200);
    const expected = expect.objectContaining({
      caseId: row.id,
      target: expect.objectContaining({ type: 'CLASSIFIED', id: notice.id }),
    });
    expect((await history(moderator)).body.items).toContainEqual(expected);
    expect((await history(outside)).body.items).toEqual([]);
  });

  it('prioritizes declared or device faculties without excluding other notices', async () => {
    const fixtures = await eventFixtures(prisma);
    const local = await fixtures.newFaculty();
    const other = await fixtures.newFaculty();
    const viewer = await fixtures.studentOf(local);
    const author = await createUser(prisma);
    const q = randomUUID();
    const { body: own } = await post(author, {
      ...sale,
      facultyId: local.id,
      title: `Local ${q}`,
    }).expect(201);
    const { body: elsewhere } = await post(author, {
      ...sale,
      facultyId: other.id,
      title: `Otra ${q}`,
    }).expect(201);
    await prisma.classifiedNotice.update({
      where: { id: own.id },
      data: { createdAt: new Date(0) },
    });
    const signedIn = () =>
      http().get(url).set('Authorization', bearer(app, viewer));
    const ids = (body: { items: { id: string }[] }) =>
      body.items.map(({ id }) => id);
    expect(
      ids(
        (
          await signedIn()
            .query({ q, preferredFacultyId: other.id })
            .expect(200)
        ).body,
      ),
    ).toEqual([own.id, elsewhere.id]);
    expect(
      ids((await signedIn().query({ q, offset: 1 }).expect(200)).body),
    ).toEqual([elsewhere.id]);
    expect(
      ids(
        (
          await http()
            .get(url)
            .query({ q, preferredFacultyId: local.id })
            .expect(200)
        ).body,
      ),
    ).toEqual([own.id, elsewhere.id]);
    expect(
      ids(
        (await signedIn().query({ q, facultyId: other.id }).expect(200)).body,
      ),
    ).toEqual([elsewhere.id]);
    expect(ids((await http().get(url).query({ q }).expect(200)).body)).toEqual([
      elsewhere.id,
      own.id,
    ]);
  });

  it('never returns contact in discovery, saves privately and checks availability on contact', async () => {
    const author = await createUser(prisma);
    const viewer = await createUser(prisma);
    const auth = bearer(app, viewer);
    const suffix = randomUUID();
    const title = `Oscilóscopio de clasificación ${suffix}`;
    const { body: notice } = await post(author, { ...sale, title }).expect(201);
    const detail = `${url}/${notice.id}`;
    const empty = await http().get(url).query({ q: '' }).expect(200);
    expect(empty.body.items).toEqual([]);
    const list = await http()
      .get(url)
      .query({
        q: `osciloscopio de clasificacion ${suffix}`,
        category: 'CALCULATORS',
      })
      .expect(200);
    expect(list.body.items).toEqual([
      expect.objectContaining({ id: notice.id }),
    ]);
    const search = await http()
      .get('/api/v1/discovery/suggestions')
      .query({ q: `osciloscopio de clasificacion ${suffix}` })
      .expect(200);
    expect(search.body.classifieds).toEqual([
      expect.objectContaining({ id: notice.id }),
    ]);
    const publicDetail = await http()
      .get(detail)
      .set('Authorization', auth)
      .expect(200);
    for (const body of [list.body, search.body, publicDetail.body]) {
      expect(JSON.stringify(body)).not.toContain(sale.contactValue);
    }
    await http().post(`${detail}/contact`).expect(401);
    const contact = await http()
      .post(`${detail}/contact`)
      .set('Authorization', auth)
      .expect(200);
    expect(contact.body).toEqual({
      method: 'EMAIL',
      href: `mailto:${sale.contactValue}`,
    });
    await http().put(`${detail}/save`).set('Authorization', auth).expect(200);
    const saved = await http()
      .get(url)
      .query({ saved: 'true' })
      .set('Authorization', auth)
      .expect(200);
    expect(saved.body.items).toEqual([
      expect.objectContaining({ id: notice.id }),
    ]);
    await prisma.classifiedNotice.update({
      where: { id: notice.id },
      data: { availability: 'PAUSED' },
    });
    await http().get(detail).expect(404);
    await http()
      .post(`${detail}/contact`)
      .set('Authorization', auth)
      .expect(404);
    const unavailable = await http()
      .get(url)
      .query({ saved: 'true' })
      .set('Authorization', auth)
      .expect(200);
    expect(unavailable.body.items).toEqual([]);
  });
});
