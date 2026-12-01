import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import type { Dirent } from 'node:fs';
import { readdir, rm } from 'node:fs/promises';
import * as path from 'node:path';
import * as sharpModule from 'sharp';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { Prisma } from '../src/generated/prisma';
import { updateTargetStatusFrom } from '../src/modules/moderation/targets';
import type { PrismaService } from '../src/prisma/prisma.service';
import { eventFixtures, type Faculty } from './fixtures/events';
import {
  bearer,
  createE2eApp,
  createUser,
  type E2eUser,
} from './support/e2e-app';

const sharp = sharpModule.default ?? sharpModule;

const DAY_MS = 24 * 3_600_000;
const inDays = (days: number) => new Date(Date.now() + days * DAY_MS);
const iso = (date: Date) => date.toISOString();
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const UPLOAD_ROOT = path.join(process.cwd(), 'public', 'uploads', 'events');
const CHANGED_MESSAGE =
  'El evento cambió mientras lo editabas. Recargá la página y probá de nuevo.';

type Tx = Prisma.TransactionClient;

/** Every file under `dir`, as sorted relative paths. */
async function storedFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(
    (): Dirent[] => [],
  );
  return entries.map((entry) => entry.name).sort();
}

const jpeg = (background: string) =>
  sharp({ create: { width: 800, height: 600, channels: 3, background } })
    .jpeg()
    .toBuffer();

/**
 * Edits and deletes racing another writer of the same evento (openspec
 * events/publishing «Editing an evento»). Each race is made deterministic by a
 * transaction of the test that holds a lock until every request waits for it.
 */
describe('PATCH and DELETE /events/:id racing other writers (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let fx: Awaited<ReturnType<typeof eventFixtures>>;
  let faculty: Faculty;
  const eventIds: string[] = [];

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
    fx = await eventFixtures(prisma);
    faculty = await fx.newFaculty();
  });

  afterAll(async () => {
    for (const id of eventIds) {
      await rm(path.join(UPLOAD_ROOT, id), { recursive: true, force: true });
    }
    await app.close();
  });

  const api = () => request(app.getHttpServer());

  /** A complete edit body for an evento seeded by the fixtures. */
  const editBody = (
    title: string,
    startsAt: Date,
    extra: Record<string, unknown> = {},
  ) => ({
    title,
    description: 'Una descripción de evento con el largo que pide el DTO.',
    category: 'TALK',
    facultyId: faculty.id,
    audience: 'UNIVERSITY',
    modality: 'IN_PERSON',
    place: 'Aula 15',
    dates: [{ startsAt: iso(startsAt) }],
    confirmed: true,
    ...extra,
  });

  /** Starts the request now and answers its response. */
  const send = (test: request.Test) =>
    new Promise<request.Response>((resolve, reject) => {
      test.then(resolve, reject);
    });

  const patch = (user: E2eUser, id: string, body: object) =>
    send(
      api()
        .patch(`/api/v1/events/${id}`)
        .set('Authorization', bearer(app, user))
        .send(body),
    );

  const patchWithFlyer = (
    user: E2eUser,
    id: string,
    body: object,
    flyer: Buffer,
  ) =>
    send(
      api()
        .patch(`/api/v1/events/${id}`)
        .set('Authorization', bearer(app, user))
        .field('payload', JSON.stringify(body))
        .attach('images', flyer, {
          filename: 'flyer.jpg',
          contentType: 'image/jpeg',
        }),
    );

  const remove = (user: E2eUser, id: string) =>
    send(
      api()
        .delete(`/api/v1/events/${id}`)
        .set('Authorization', bearer(app, user)),
    );

  /**
   * Runs `lock` in a transaction of its own and keeps it open until
   * `release`, which runs `then` in it and commits.
   */
  async function holding(lock: (tx: Tx) => Promise<unknown>) {
    let locked!: () => void;
    const isLocked = new Promise<void>((resolve) => (locked = resolve));
    let release!: (then: (tx: Tx) => Promise<unknown>) => void;
    const released = new Promise<(tx: Tx) => Promise<unknown>>(
      (resolve) => (release = resolve),
    );
    const committed = prisma.$transaction(
      async (tx) => {
        await lock(tx);
        locked();
        const then = await released;
        await then(tx);
      },
      { timeout: 30_000 },
    );
    await isLocked;
    return (then: (tx: Tx) => Promise<unknown> = async () => undefined) => {
      release(then);
      return committed;
    };
  }

  const lockRow = (tx: Tx, id: string) =>
    tx.$executeRaw`SELECT 1 FROM "events" WHERE "id" = ${id}::uuid FOR UPDATE`;

  /** Waits until `count` sessions of this database wait for a lock. */
  async function waitForWaiting(count: number) {
    for (let attempt = 0; attempt < 400; attempt += 1) {
      const [{ waiting }] = await prisma.$queryRaw<{ waiting: number }[]>`
        SELECT count(*)::int AS "waiting" FROM pg_stat_activity
        WHERE datname = current_database()
          AND cardinality(pg_blocking_pids(pid)) > 0`;
      if (waiting >= count) return;
      await sleep(25);
    }
    throw new Error(`fewer than ${count} sessions waited for a lock`);
  }

  async function seed(options: Parameters<typeof fx.seedEvent>[1] = {}) {
    const event = await fx.seedEvent(faculty, options);
    eventIds.push(event.id);
    return event;
  }

  it('«Moderation decides during the edit»: a retiro saved while the edit waits refuses the edit, and the evento stays Retirado untouched', async () => {
    const startsAt = inDays(7);
    const event = await seed({ dates: [{ startsAt }] });
    const commitRetiro = await holding(async (tx) =>
      expect(
        await updateTargetStatusFrom(
          tx,
          { type: 'EVENT', id: event.id },
          'PUBLISHED',
          { publicationStatus: 'REMOVED', statusChangedAt: new Date() },
        ),
      ).toBe(true),
    );

    const edit = patch(
      fx.author,
      event.id,
      editBody(event.title, startsAt, { place: 'Aula 8' }),
    );
    await waitForWaiting(1);
    await commitRetiro();
    const response = await edit;

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({
      code: 'EVENT_CHANGED',
      message: CHANGED_MESSAGE,
    });
    const row = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
      include: { dates: { select: { id: true } } },
    });
    expect(row).toMatchObject({
      status: 'REMOVED',
      place: 'Aula 15',
      dates: [{ id: event.dates[0].id }],
    });
    expect(
      await prisma.moderationCase.count({ where: { eventId: event.id } }),
    ).toBe(0);
  });

  it('«Reported during an edit»: an edit that goes to revisión previa and a report filed on the same evento both end, the report first', async () => {
    const startsAt = inDays(7);
    // An author of its own keeps the fixtures' author under the write limit.
    const author = await createUser(prisma);
    const event = await seed({ authorId: author.id, dates: [{ startsAt }] });
    const reporter = await createUser(prisma);
    // The report advisory lock: the report queues for it first, the edit second.
    const release = await holding(
      (tx) =>
        tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${event.id}, 0))`,
    );

    const reported = send(
      api()
        .post('/api/v1/reports')
        .set('Authorization', bearer(app, reporter))
        .send({
          targetType: 'EVENT',
          targetId: event.id,
          reason: 'NO_RELACIONADO',
        }),
    );
    await waitForWaiting(1);
    const edit = patch(
      author,
      event.id,
      editBody(event.title, startsAt, {
        registrationUrl: 'https://bit.ly/inscripcion',
      }),
    );
    await waitForWaiting(2);
    await release();
    const [filed, edited] = await Promise.all([reported, edit]);

    expect(filed.status).toBe(202);
    expect(filed.body).toEqual({ status: 'RECEIVED' });
    expect(edited.status).toBe(409);
    expect(edited.body).toMatchObject({
      code: 'EVENT_UNDER_REPORT',
      message:
        'Este evento tiene reportes pendientes de revisión. Vas a poder hacer este cambio cuando moderación decida.',
    });
    const row = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(row).toMatchObject({
      status: 'PUBLISHED',
      reviewReason: null,
      registrationUrl: null,
    });
    expect(
      await prisma.moderationCase.findMany({
        where: { eventId: event.id },
        select: { kind: true, status: true },
      }),
    ).toEqual([{ kind: 'REPORTS', status: 'OPEN' }]);
    expect(
      await prisma.report.count({
        where: { eventId: event.id, reporterId: reporter.id },
      }),
    ).toBe(1);
  });

  it('«Deleted during a resubmission»: a deletion saved first answers the resubmission 404 and opens no caso', async () => {
    const startsAt = inDays(7);
    const event = await seed({
      dates: [{ startsAt }],
      status: 'REJECTED',
      reviewReason: 'URL_SHORTENER',
    });
    const release = await holding((tx) => lockRow(tx, event.id));

    const deletion = remove(fx.author, event.id);
    await waitForWaiting(1);
    const resubmission = patch(
      fx.author,
      event.id,
      editBody(event.title, startsAt, {
        registrationUrl: 'https://forms.example.com/git',
      }),
    );
    await waitForWaiting(2);
    await release();
    const [deleted, resubmitted] = await Promise.all([deletion, resubmission]);

    expect(deleted.status).toBe(204);
    expect(resubmitted.status).toBe(404);
    expect(resubmitted.body).toMatchObject({ message: 'Evento no encontrado' });
    const row = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(row).toMatchObject({
      status: 'REJECTED',
      reviewReason: 'URL_SHORTENER',
      registrationUrl: null,
      deletedAt: expect.any(Date),
    });
    expect(
      await prisma.moderationCase.count({ where: { eventId: event.id } }),
    ).toBe(0);
    expect(
      await prisma.moderationEvent.count({ where: { eventId: event.id } }),
    ).toBe(0);
  });

  it('answers 404 to a second deletion that waited for the first', async () => {
    const event = await seed();
    const release = await holding((tx) => lockRow(tx, event.id));

    const first = remove(fx.author, event.id);
    await waitForWaiting(1);
    const second = remove(fx.author, event.id);
    await waitForWaiting(2);
    await release();

    expect(
      (await Promise.all([first, second])).map(({ status }) => status),
    ).toEqual([204, 404]);
  });

  it('two flyer replacements at the same time leave exactly the files of the last one', async () => {
    const startsAt = inDays(7);
    const title = `Evento ${randomUUID().slice(0, 8)}`;
    const published = await send(
      api()
        .post('/api/v1/events')
        .set('Authorization', bearer(app, fx.author))
        .field('payload', JSON.stringify(editBody(title, startsAt)))
        .attach('images', await jpeg('red'), {
          filename: 'flyer.jpg',
          contentType: 'image/jpeg',
        }),
    );
    expect(published.status).toBe(201);
    const id = published.body.event.id as string;
    eventIds.push(id);
    const release = await holding((tx) => lockRow(tx, id));

    const first = patchWithFlyer(
      fx.author,
      id,
      editBody(title, startsAt),
      await jpeg('green'),
    );
    await waitForWaiting(1);
    const second = patchWithFlyer(
      fx.author,
      id,
      editBody(title, startsAt),
      await jpeg('blue'),
    );
    await waitForWaiting(2);
    await release();
    const responses = await Promise.all([first, second]);

    expect(responses.map(({ status }) => status)).toEqual([200, 200]);
    const rows = await prisma.eventImage.findMany({ where: { eventId: id } });
    expect(rows).toHaveLength(1);
    expect(await storedFiles(path.join(UPLOAD_ROOT, id))).toEqual([
      path.posix.basename(rows[0].path),
    ]);
  });

  it('two edits racing the duplicate check end with one saved and one refused as DUPLICATE_EVENT', async () => {
    const startsAt = inDays(9);
    const first = await seed();
    const second = await seed();
    const title = `Taller común ${randomUUID().slice(0, 8)}`;
    const release = await holding((tx) => lockRow(tx, first.id));

    const firstEdit = patch(fx.author, first.id, editBody(title, startsAt));
    await waitForWaiting(1);
    const secondEdit = patch(fx.author, second.id, editBody(title, startsAt));
    await waitForWaiting(2);
    await release();
    const [saved, refused] = await Promise.all([firstEdit, secondEdit]);

    expect(saved.status).toBe(200);
    expect(refused.status).toBe(409);
    expect(refused.body).toMatchObject({
      code: 'DUPLICATE_EVENT',
      eventId: first.id,
      message: 'Ya publicaste este evento para esa fecha',
    });
    const rows = await prisma.event.findMany({
      where: { id: { in: [first.id, second.id] } },
      select: { id: true, title: true },
    });
    expect(rows).toEqual(
      expect.arrayContaining([
        { id: first.id, title },
        { id: second.id, title: second.title },
      ]),
    );
  });
});
