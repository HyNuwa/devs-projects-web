import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { FI_UNJU_FACULTY_ID as facultyId } from '../src/modules/institutions/institutions.constants';
import type { PrismaService } from '../src/prisma/prisma.service';
import { bearer, createE2eApp, createUser } from './support/e2e-app';

let app: NestExpressApplication;
let prisma: PrismaService;

beforeAll(async () => {
  ({ app, prisma } = await createE2eApp());
});
afterAll(async () => {
  await app?.close();
});

it('rejects unrecognized autocomplete query parameters', async () => {
  await request(app.getHttpServer())
    .get('/api/v1/tags')
    .query({ q: 'limites', unexpected: '1' })
    .expect(400);
});

it('publishes and discovers shared tags without treating hidden associations as public', async () => {
  const http = request(app.getHttpServer());
  const auth = bearer(app, await createUser(prisma));
  const key = `limites-${randomUUID().slice(0, 8)}`;
  const label = key.replace('limites', 'límites');
  const tags = [` #${label.toUpperCase()} `, key];
  const normalized = [{ key, label }];
  const topic = `taller-${randomUUID().slice(0, 8)}`;
  const noticePayload = {
    facultyId,
    title: 'Ayuda con ejercicios',
    description: 'Clases prácticas para primer año.',
    contactMethod: 'EMAIL',
    contactValue: 'test-contact@example.com',
    confirmed: true,
  };
  const notice = (
    await http
      .post('/api/v1/classifieds')
      .set('Authorization', auth)
      .send({
        ...noticePayload,
        tags,
        intent: 'OFFER_TUTORING',
        modality: 'VIRTUAL',
      })
      .expect(201)
  ).body;
  expect(notice).toMatchObject({ tags: normalized, subjects: [] });
  await http
    .post('/api/v1/classifieds')
    .set('Authorization', auth)
    .send({
      ...noticePayload,
      tags: ['mal!'],
      intent: 'SEEK_TUTORING',
    })
    .expect(400);
  await http
    .post('/api/v1/classifieds')
    .set('Authorization', auth)
    .send({
      ...noticePayload,
      intent: 'SEEK_TUTORING',
    })
    .expect(201);

  const eventPayload = {
    facultyId,
    title: 'Taller de técnicas de estudio',
    description: 'Traé los ejercicios que querés preparar.',
    category: 'WORKSHOP',
    audience: 'UNIVERSITY',
    modality: 'IN_PERSON',
    place: 'Aula 15',
    dates: [{ startsAt: new Date(Date.now() + 86_400_000).toISOString() }],
    confirmed: true,
  };
  await http
    .post('/api/v1/events')
    .set('Authorization', auth)
    .send({ ...eventPayload, tags: ['mal!'] })
    .expect(400);
  const { event } = (
    await http
      .post('/api/v1/events')
      .set('Authorization', auth)
      .send({ ...eventPayload, tags: [...tags, topic] })
      .expect(201)
  ).body;
  const eventTags = normalized.concat({ key: topic, label: topic });
  for (const path of [
    `/api/v1/events/${event.id}`,
    `/api/v1/events/${event.id}/edit`,
  ]) {
    await http
      .get(path)
      .set('Authorization', auth)
      .expect(200)
      .expect(({ body }) => expect(body.tags).toEqual(eventTags));
  }
  await http
    .get('/api/v1/classifieds')
    .query({ tab: 'tutoring', tag: label })
    .expect(200)
    .expect(({ body }) =>
      expect(body.items).toMatchObject([{ id: notice.id, tags: normalized }]),
    );
  await http
    .get('/api/v1/events')
    .query({ tag: label })
    .expect(200)
    .expect(({ body }) =>
      expect(body.items).toMatchObject([
        {
          eventId: event.id,
          tags: eventTags,
        },
      ]),
    );
  await http
    .get('/api/v1/discovery/suggestions')
    .query({ q: key })
    .expect(200)
    .expect(({ body }) => {
      expect(body.classifieds).toContainEqual(
        expect.objectContaining({ id: notice.id }),
      );
      expect(body.events).toContainEqual(
        expect.objectContaining({ id: event.id }),
      );
    });
  await http.get('/api/v1/tags').query({ q: key }).expect(200, normalized);
  await http
    .get('/api/v1/classifieds')
    .query({ q: '%', tab: 'tutoring' })
    .expect(200)
    .expect(({ body }) =>
      expect(body.items).not.toContainEqual(
        expect.objectContaining({ id: notice.id }),
      ),
    );
  await http
    .get('/api/v1/discovery/suggestions')
    .query({ q: '%' })
    .expect(200)
    .expect(({ body }) =>
      expect(body.events).not.toContainEqual(
        expect.objectContaining({ id: event.id }),
      ),
    );

  await prisma.classifiedNotice.update({
    where: { id: notice.id },
    data: { status: 'HIDDEN', hiddenAt: new Date() },
  });
  await http
    .get('/api/v1/tags')
    .query({ q: key, scope: 'classifieds' })
    .expect(200, []);
  await http.get('/api/v1/tags').query({ q: key }).expect(200, normalized);
  await prisma.event.update({
    where: { id: event.id },
    data: { status: 'REMOVED' },
  });
  await http.get('/api/v1/tags').query({ q: key }).expect(200, []);
  await http
    .get('/api/v1/events')
    .query({ tag: label })
    .expect(200)
    .expect(({ body }) => expect(body.items).toEqual([]));
});
