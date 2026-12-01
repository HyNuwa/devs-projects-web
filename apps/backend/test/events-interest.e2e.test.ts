import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { PrismaService } from '../src/prisma/prisma.service';
import {
  eventFixtures,
  type EventEntry,
  type SeededEvent,
} from './fixtures/events';
import {
  bearer,
  createE2eApp,
  createUser,
  type E2eUser,
} from './support/e2e-app';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR_MS);

const RETIRO_REASON = 'Es publicidad, no un evento de la vida universitaria.';

type Method = 'put' | 'delete';
type Ficha = {
  interestCount: number;
  viewer: { isAuthor: boolean; interested: boolean; saved: boolean } | null;
};

/**
 * Me interesa and Guardar (openspec events/interest): `PUT` marks or saves,
 * `DELETE` unmarks or unsaves, both idempotent, and `interest_count` always
 * equals the evento's `event_interests` rows.
 */
describe('Me interesa and Guardar (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let fx: Awaited<ReturnType<typeof eventFixtures>>;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
    await app.listen(0, '127.0.0.1');
    fx = await eventFixtures(prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  function send(method: Method | 'get', path: string, viewer?: E2eUser) {
    const call = http()[method](`/api/v1${path}`);
    return viewer ? call.set('Authorization', bearer(app, viewer)) : call;
  }
  const interest = (method: Method, id: string, viewer?: E2eUser) =>
    send(method, `/events/${id}/interest`, viewer);
  const save = (method: Method, id: string, viewer?: E2eUser) =>
    send(method, `/events/${id}/save`, viewer);
  const post = (viewer: E2eUser, path: string, body: object) =>
    http()
      .post(`/api/v1${path}`)
      .set('Authorization', bearer(app, viewer))
      .send(body);

  async function ficha(id: string, viewer?: E2eUser) {
    const response = await send('get', `/events/${id}`, viewer);
    expect(response.status).toBe(200);
    return response.body as Ficha & Record<string, unknown>;
  }

  /** The event ids of the viewer's listing for `filter`, `saved` or `interested`. */
  async function listedIds(
    viewer: E2eUser,
    filter: 'saved' | 'interested',
  ): Promise<string[]> {
    const response = await send('get', `/events?${filter}=true`, viewer);
    expect(response.status).toBe(200);
    return (response.body.items as EventEntry[]).map((entry) => entry.eventId);
  }

  /** The denormalized count next to the rows it must match. */
  async function state(eventId: string) {
    const event = await prisma.event.findUniqueOrThrow({
      where: { id: eventId },
      select: {
        interestCount: true,
        _count: { select: { interests: true, saves: true } },
      },
    });
    return {
      interestCount: event.interestCount,
      interests: event._count.interests,
      saves: event._count.saves,
    };
  }

  /** `count` new accounts that mark `event` through the API. */
  async function markedBy(count: number, event: SeededEvent) {
    const users: E2eUser[] = [];
    for (let i = 0; i < count; i++) {
      const user = await createUser(prisma);
      expect((await interest('put', event.id, user)).status).toBe(200);
      users.push(user);
    }
    return users;
  }

  describe('Me interesa', () => {
    it('«Student marks an evento», «Marking twice» and «Unmark»: 4 → 5, stays 5, back to 4', async () => {
      const event = await fx.seedEvent(await fx.newFaculty());
      await markedBy(4, event);
      const { updatedAt } = await prisma.event.findUniqueOrThrow({
        where: { id: event.id },
        select: { updatedAt: true },
      });
      const student = await createUser(prisma);

      const marked = await interest('put', event.id, student);
      expect([marked.status, marked.body]).toEqual([
        200,
        { interested: true, interestCount: 5 },
      ]);
      const after = await ficha(event.id, student);
      expect([after.interestCount, after.viewer?.interested]).toEqual([
        5,
        true,
      ]);

      const twice = await interest('put', event.id, student);
      expect([twice.status, twice.body]).toEqual([
        200,
        { interested: true, interestCount: 5 },
      ]);
      expect(await state(event.id)).toMatchObject({
        interestCount: 5,
        interests: 5,
      });

      for (let i = 0; i < 2; i++) {
        const unmarked = await interest('delete', event.id, student);
        expect([unmarked.status, unmarked.body]).toEqual([
          200,
          { interested: false, interestCount: 4 },
        ]);
      }
      const back = await ficha(event.id, student);
      expect([back.interestCount, back.viewer?.interested]).toEqual([4, false]);
      expect(await state(event.id)).toMatchObject({
        interestCount: 4,
        interests: 4,
      });
      // A mark is not an edit: Mis envíos dates status changes by `updatedAt`.
      expect(
        await prisma.event.findUniqueOrThrow({
          where: { id: event.id },
          select: { updatedAt: true },
        }),
      ).toEqual({ updatedAt });
    });

    it('«Author marks their own evento»: refused with OWN_EVENT, and unmarking it is a no-op', async () => {
      const event = await fx.seedEvent(await fx.newFaculty());
      await markedBy(2, event);

      const own = await interest('put', event.id, fx.author);
      expect(own.status).toBe(403);
      expect(own.body).toMatchObject({ code: 'OWN_EVENT' });
      expect(await state(event.id)).toMatchObject({
        interestCount: 2,
        interests: 2,
      });

      const unmark = await interest('delete', event.id, fx.author);
      expect([unmark.status, unmark.body]).toEqual([
        200,
        { interested: false, interestCount: 2 },
      ]);
      expect((await ficha(event.id, fx.author)).viewer).toEqual({
        isAuthor: true,
        interested: false,
        saved: false,
      });
    });

    it('marking a fully past evento is refused with EVENT_PAST; unmarking and saving it are not', async () => {
      const faculty = await fx.newFaculty();
      const lastWeek = new Date(Date.now() - 7 * DAY_MS);
      const past = await fx.seedEvent(faculty, {
        dates: [
          {
            startsAt: lastWeek,
            endsAt: new Date(lastWeek.getTime() + HOUR_MS),
          },
          // Without an end, past 3 hours after its start.
          { startsAt: hoursAgo(4) },
        ],
      });
      const earlier = await createUser(prisma);
      await fx.markInterest(earlier.id, past);
      await prisma.event.update({
        where: { id: past.id },
        data: { interestCount: 1 },
      });
      const student = await createUser(prisma);

      const refused = await interest('put', past.id, student);
      expect(refused.status).toBe(409);
      expect(refused.body).toMatchObject({ code: 'EVENT_PAST' });
      expect(await state(past.id)).toMatchObject({
        interestCount: 1,
        interests: 1,
      });

      const unmark = await interest('delete', past.id, earlier);
      expect([unmark.status, unmark.body]).toEqual([
        200,
        { interested: false, interestCount: 0 },
      ]);
      const saved = await save('put', past.id, student);
      expect([saved.status, saved.body]).toEqual([200, { saved: true }]);
      expect(await state(past.id)).toEqual({
        interestCount: 0,
        interests: 0,
        saves: 1,
      });

      // A fecha without an end is upcoming for 3 hours after its start.
      const open = await fx.seedEvent(faculty, {
        dates: [{ startsAt: hoursAgo(2) }],
      });
      expect((await interest('put', open.id, student)).body).toEqual({
        interested: true,
        interestCount: 1,
      });
    });

    it('keeps the count equal to the rows through 10 concurrent toggles from different accounts', async () => {
      const event = await fx.seedEvent(await fx.newFaculty());
      const accounts = await Promise.all(
        Array.from({ length: 10 }, () => createUser(prisma)),
      );

      const marks = await Promise.all(
        accounts.map((account) => interest('put', event.id, account)),
      );
      expect(marks.map((response) => response.status)).toEqual(
        Array(10).fill(200),
      );
      expect(await state(event.id)).toMatchObject({
        interestCount: 10,
        interests: 10,
      });

      const leaving = accounts.slice(0, 5);
      const staying = accounts.slice(5);
      const toggles = await Promise.all(
        leaving.flatMap((account, index) => [
          interest('delete', event.id, account),
          interest('put', event.id, staying[index]),
          interest('delete', event.id, account),
        ]),
      );
      expect(toggles.map((response) => response.status)).toEqual(
        Array(15).fill(200),
      );
      expect(await state(event.id)).toMatchObject({
        interestCount: 5,
        interests: 5,
      });
      expect(
        (
          await prisma.eventInterest.findMany({
            where: { eventId: event.id },
            select: { userId: true },
          })
        )
          .map((row) => row.userId)
          .sort(),
      ).toEqual(staying.map((account) => account.id).sort());
    });

    it('5 concurrent marks from one account count once', async () => {
      const event = await fx.seedEvent(await fx.newFaculty());
      const student = await createUser(prisma);

      const responses = await Promise.all(
        Array.from({ length: 5 }, () => interest('put', event.id, student)),
      );

      expect(
        responses.map((response) => [response.status, response.body]),
      ).toEqual(Array(5).fill([200, { interested: true, interestCount: 1 }]));
      expect(await state(event.id)).toMatchObject({
        interestCount: 1,
        interests: 1,
      });
    });

    it('«Nobody sees who»: the author and a moderator see 5 and no marking account anywhere', async () => {
      const faculty = await fx.newFaculty();
      const event = await fx.seedEvent(faculty);
      const markers = await markedBy(5, event);
      const moderator = await createUser(
        prisma,
        'MODERATOR',
        {},
        { faculties: [faculty.id] },
      );
      expect(
        (
          await post(await createUser(prisma), '/reports', {
            targetType: 'EVENT',
            targetId: event.id,
            reason: 'NO_RELACIONADO',
          })
        ).status,
      ).toBe(202);
      const caso = await prisma.moderationCase.findFirstOrThrow({
        where: { eventId: event.id, status: 'OPEN' },
      });
      // Saving puts the evento in each viewer's Guardados, so its entry is there.
      for (const viewer of [fx.author, moderator]) {
        expect((await save('put', event.id, viewer)).status).toBe(200);
      }
      const identities = (
        await prisma.user.findMany({
          where: { id: { in: markers.map((marker) => marker.id) } },
          select: { id: true, username: true, email: true },
        })
      ).flatMap(({ id, username, email }) => [id, username, email]);
      expect(identities).toHaveLength(15);

      const bodies: [string, unknown][] = [];
      for (const viewer of [fx.author, moderator]) {
        const body = await ficha(event.id, viewer);
        expect(body.interestCount).toBe(5);
        bodies.push([`ficha ${viewer.role}`, body]);
        const listing = await send('get', '/events?saved=true', viewer);
        const entry = (listing.body.items as EventEntry[]).find(
          (item) => item.eventId === event.id,
        );
        expect(entry?.interestCount).toBe(5);
        bodies.push([`listing ${viewer.role}`, listing.body]);
      }
      const detail = await send(
        'get',
        `/moderation/cases/${caso.id}`,
        moderator,
      );
      expect(detail.status).toBe(200);
      bodies.push(['caso detail', detail.body]);
      const submissions = await send('get', '/me/submissions', fx.author);
      expect(submissions.status).toBe(200);
      bodies.push(['Mis envíos', submissions.body]);

      for (const [surface, body] of bodies) {
        const json = JSON.stringify(body);
        for (const identity of identities) {
          expect(json, `${surface} reveals ${identity}`).not.toContain(
            identity,
          );
        }
      }
    });
  });

  describe('restricted accounts', () => {
    const silencedFields = () => ({
      isMuted: true,
      mutedUntil: new Date(Date.now() + 3 * DAY_MS),
    });
    const suspendedFields = { isBanned: true, bannedUntil: null };

    it('a silenced account cannot mark or unmark, and the count does not change', async () => {
      const event = await fx.seedEvent(await fx.newFaculty());
      await markedBy(2, event);
      const silenced = await createUser(prisma, 'USER', silencedFields());
      const marker = await createUser(prisma);
      expect((await interest('put', event.id, marker)).status).toBe(200);
      await prisma.user.update({
        where: { id: marker.id },
        data: silencedFields(),
      });

      const marked = await interest('put', event.id, silenced);
      const unmarked = await interest('delete', event.id, marker);

      for (const response of [marked, unmarked]) {
        expect([response.status, response.body.code]).toEqual([
          403,
          'ACCOUNT_MUTED',
        ]);
        expect(response.body.message).toEqual(expect.any(String));
      }
      expect(await state(event.id)).toMatchObject({
        interestCount: 3,
        interests: 3,
      });
    });

    it('a suspended account cannot mark or unmark', async () => {
      const event = await fx.seedEvent(await fx.newFaculty());
      const suspended = await createUser(prisma, 'USER', suspendedFields);

      for (const method of ['put', 'delete'] as const) {
        const response = await interest(method, event.id, suspended);
        expect([response.status, response.body.code]).toEqual([
          403,
          'ACCOUNT_SUSPENDED',
        ]);
      }
      expect(await state(event.id)).toMatchObject({
        interestCount: 0,
        interests: 0,
      });
    });

    it('a silenced account can still save and unsave', async () => {
      const event = await fx.seedEvent(await fx.newFaculty());
      const silenced = await createUser(prisma, 'USER', silencedFields());

      const saved = await save('put', event.id, silenced);
      expect([saved.status, saved.body]).toEqual([200, { saved: true }]);
      const unsaved = await save('delete', event.id, silenced);
      expect([unsaved.status, unsaved.body]).toEqual([200, { saved: false }]);
    });
  });

  describe('Guardar', () => {
    it('«Student saves an evento»: Guardados lists it and its count does not change', async () => {
      const event = await fx.seedEvent(await fx.newFaculty());
      await markedBy(3, event);
      const student = await createUser(prisma);

      for (let i = 0; i < 2; i++) {
        const saved = await save('put', event.id, student);
        expect([saved.status, saved.body]).toEqual([200, { saved: true }]);
      }
      expect(await listedIds(student, 'saved')).toEqual([event.id]);
      const body = await ficha(event.id, student);
      expect([body.interestCount, body.viewer]).toEqual([
        3,
        { isAuthor: false, interested: false, saved: true },
      ]);
      expect(await state(event.id)).toEqual({
        interestCount: 3,
        interests: 3,
        saves: 1,
      });

      for (let i = 0; i < 2; i++) {
        const unsaved = await save('delete', event.id, student);
        expect([unsaved.status, unsaved.body]).toEqual([200, { saved: false }]);
      }
      expect(await listedIds(student, 'saved')).toEqual([]);
      expect(await state(event.id)).toEqual({
        interestCount: 3,
        interests: 3,
        saves: 0,
      });
    });

    it('the author may save their own evento', async () => {
      const event = await fx.seedEvent(await fx.newFaculty());

      const saved = await save('put', event.id, fx.author);

      expect([saved.status, saved.body]).toEqual([200, { saved: true }]);
      expect((await ficha(event.id, fx.author)).viewer).toEqual({
        isAuthor: true,
        interested: false,
        saved: true,
      });
      expect((await state(event.id)).interestCount).toBe(0);
    });
  });

  describe('which eventos and who', () => {
    it('signed out answers 401, a malformed id 400 and an unknown one 404', async () => {
      const event = await fx.seedEvent(await fx.newFaculty());
      const student = await createUser(prisma);

      for (const call of [interest, save]) {
        for (const method of ['put', 'delete'] as const) {
          expect((await call(method, event.id)).status).toBe(401);
          expect((await call(method, 'not-a-uuid', student)).status).toBe(400);
          expect((await call(method, randomUUID(), student)).status).toBe(404);
        }
      }
      expect(await state(event.id)).toEqual({
        interestCount: 0,
        interests: 0,
        saves: 0,
      });
    });

    it('hidden, in revisión previa, rejected or removed eventos are not found, and their marks are kept', async () => {
      const faculty = await fx.newFaculty();
      const student = await createUser(prisma);
      const notPublic = [
        await fx.seedEvent(faculty, {
          status: 'HIDDEN',
          hiddenAt: hoursAgo(1),
        }),
        await fx.seedEvent(faculty, { status: 'PENDING_REVIEW' }),
        await fx.seedEvent(faculty, { status: 'REJECTED' }),
        await fx.seedEvent(faculty, { status: 'REMOVED', interestCount: 1 }),
      ];
      const removed = notPublic[3];
      await fx.markInterest(student.id, removed);
      await fx.saveAll(student.id, [removed]);

      for (const event of notPublic) {
        for (const viewer of [student, fx.author]) {
          for (const call of [interest, save]) {
            for (const method of ['put', 'delete'] as const) {
              expect(
                (await call(method, event.id, viewer)).status,
                `${method} ${event.id}`,
              ).toBe(404);
            }
          }
        }
      }
      expect(await state(removed.id)).toEqual({
        interestCount: 1,
        interests: 1,
        saves: 1,
      });
    });

    it('a deleted evento keeps its marks, and every endpoint answers not found', async () => {
      const event = await fx.seedEvent(await fx.newFaculty());
      const [marker] = await markedBy(3, event);
      expect((await save('put', event.id, marker)).status).toBe(200);

      expect(
        (await send('delete', `/events/${event.id}`, fx.author)).status,
      ).toBe(204);

      expect(await state(event.id)).toEqual({
        interestCount: 3,
        interests: 3,
        saves: 1,
      });
      expect((await send('get', `/events/${event.id}`, marker)).status).toBe(
        404,
      );
      for (const viewer of [marker, fx.author]) {
        for (const call of [interest, save]) {
          for (const method of ['put', 'delete'] as const) {
            expect((await call(method, event.id, viewer)).status).toBe(404);
          }
        }
      }
      expect(await state(event.id)).toEqual({
        interestCount: 3,
        interests: 3,
        saves: 1,
      });
      expect(await listedIds(marker, 'interested')).not.toContain(event.id);
    });

    it('«Retirado and restored»: 7 interested are kept through a retiro and shown again after an accepted appeal', async () => {
      const faculty = await fx.newFaculty();
      const event = await fx.seedEvent(faculty);
      const markers = await markedBy(7, event);
      const [decider, reviewer] = await Promise.all(
        [0, 1].map(() =>
          createUser(prisma, 'MODERATOR', {}, { faculties: [faculty.id] }),
        ),
      );
      expect(
        (
          await post(await createUser(prisma), '/reports', {
            targetType: 'EVENT',
            targetId: event.id,
            reason: 'NO_RELACIONADO',
          })
        ).status,
      ).toBe(202);
      const caso = await prisma.moderationCase.findFirstOrThrow({
        where: { eventId: event.id, status: 'OPEN' },
      });

      expect(
        (
          await post(decider, `/moderation/cases/${caso.id}/decision`, {
            decision: 'REMOVE',
            reason: RETIRO_REASON,
          })
        ).status,
      ).toBe(201);

      expect((await send('get', `/events/${event.id}`)).status).toBe(404);
      expect(
        (await send('get', `/events/${event.id}`, markers[0])).status,
      ).toBe(404);
      expect(await listedIds(markers[0], 'interested')).not.toContain(event.id);
      const newcomer = await createUser(prisma);
      expect((await interest('put', event.id, newcomer)).status).toBe(404);
      expect((await interest('delete', event.id, markers[1])).status).toBe(404);
      expect(await state(event.id)).toMatchObject({
        interestCount: 7,
        interests: 7,
      });

      const filed = await post(fx.author, '/me/appeals', {
        kind: 'RETIRO',
        caseId: caso.id,
        explanation: 'Es la charla anual de la facultad, abierta a todos.',
      });
      expect(filed.status).toBe(201);
      expect(
        (
          await post(reviewer, `/moderation/appeals/${filed.body.id}/answer`, {
            accept: true,
            answer: 'Es un evento de la facultad: se restaura.',
          })
        ).status,
      ).toBe(201);

      const restored = await ficha(event.id, markers[0]);
      expect([restored.interestCount, restored.viewer?.interested]).toEqual([
        7,
        true,
      ]);
      expect((await ficha(event.id)).interestCount).toBe(7);
      expect(await listedIds(markers[0], 'interested')).toEqual([event.id]);
      expect(await state(event.id)).toMatchObject({
        interestCount: 7,
        interests: 7,
      });
    });
  });
});
