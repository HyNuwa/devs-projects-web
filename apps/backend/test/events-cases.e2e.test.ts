import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { Prisma, ReportReason } from '../src/generated/prisma';
import { normalizeEventTitle } from '../src/modules/events/event-rules';
import type { PrismaService } from '../src/prisma/prisma.service';
import {
  bearer,
  createE2eApp,
  createUser,
  type E2eUser,
} from './support/e2e-app';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const inDays = (days: number) => new Date(Date.now() + days * DAY_MS);
const iso = (date: Date) => date.toISOString();

const DESCRIPTION =
  'Una competencia de programación por equipos para estudiantes de ingeniería.';

/**
 * Evento casos in Casos (openspec events/publishing «Evento casos in the
 * moderation panel»). FI is a facultad of a universidad of this file, so no
 * other file's moderator covers it.
 */
describe('Evento casos in the Casos API (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());

  const tag = randomUUID().slice(0, 6).toUpperCase();
  let universityId: string;
  let faculty: { id: string; name: string; shortName: string };
  let modFI: E2eUser;

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
    ({ id: universityId } = await prisma.university.create({
      data: { name: `Universidad casos ${tag}`, shortName: `UC${tag}` },
      select: { id: true },
    }));
    faculty = await prisma.faculty.create({
      data: { universityId, name: `Facultad FI ${tag}`, shortName: 'FI' },
      select: { id: true, name: true, shortName: true },
    });
    modFI = await createUser(
      prisma,
      'MODERATOR',
      {},
      { faculties: [faculty.id] },
    );
  });

  afterAll(async () => {
    // moderation_events is append-only: its rows stay, as in every history test.
    await prisma.event.deleteMany({ where: { facultyId: faculty.id } });
    await prisma.material.deleteMany({
      where: { subject: { facultyId: faculty.id } },
    });
    await prisma.subject.deleteMany({ where: { facultyId: faculty.id } });
    await prisma.moderatorScope.deleteMany({
      where: { facultyId: faculty.id },
    });
    await prisma.faculty.deleteMany({ where: { universityId } });
    await prisma.university.delete({ where: { id: universityId } });
    await app.close();
  });

  const get = (user: E2eUser, path: string) =>
    http().get(`/api/v1${path}`).set('Authorization', bearer(app, user));
  const post = (user: E2eUser, path: string, body: object) =>
    http()
      .post(`/api/v1${path}`)
      .set('Authorization', bearer(app, user))
      .send(body);

  /** An evento of FI written straight to the database, published by default. */
  async function seedEvent(
    author: E2eUser,
    extra: Partial<Prisma.EventUncheckedCreateInput> = {},
  ) {
    const title = `Hackatón ${randomUUID().slice(0, 8)}`;
    return prisma.event.create({
      data: {
        authorId: author.id,
        facultyId: faculty.id,
        title,
        normalizedTitle: normalizeEventTitle(title),
        description: DESCRIPTION,
        category: 'COMPETITION',
        audience: 'UNIVERSITY',
        modality: 'IN_PERSON',
        place: 'Aula Magna',
        dates: { create: [{ startsAt: inDays(7) }] },
        ...extra,
      },
    });
  }

  /** Opens a caso on the evento with a report through the API. */
  async function report(
    eventId: string,
    reason: ReportReason = 'NO_RELACIONADO',
  ) {
    await post(await createUser(prisma), '/reports', {
      targetType: 'EVENT',
      targetId: eventId,
      reason,
    }).expect(202);
    return prisma.moderationCase.findFirstOrThrow({
      where: { eventId, status: 'OPEN' },
    });
  }

  async function detailOf(caseId: string) {
    const response = await get(modFI, `/moderation/cases/${caseId}`);
    expect(response.status).toBe(200);
    return response.body as {
      target: Record<string, unknown>;
      author: Record<string, unknown>;
      viewer: Record<string, unknown>;
    };
  }

  const facultySummary = () => ({
    id: faculty.id,
    name: faculty.name,
    shortName: faculty.shortName,
  });

  describe('«Evento casos in the moderation panel»', () => {
    it('«Moderator opens an evento caso»: an FI moderator gets the cover, title, tipo, facultad, every fecha, place, links, description and author', async () => {
      const author = await createUser(prisma, 'USER', {
        displayName: 'Ana Pérez',
      });
      const past = {
        startsAt: inDays(-3),
        endsAt: new Date(Date.now() - 3 * DAY_MS + 2 * HOUR_MS),
      };
      const soon = { startsAt: inDays(5), endsAt: null };
      const later = {
        startsAt: inDays(12),
        endsAt: new Date(Date.now() + 12 * DAY_MS + 3 * HOUR_MS),
      };
      const event = await seedEvent(author, {
        modality: 'HYBRID',
        place: 'Aula 15',
        onlineUrl: 'https://meet.example.com/hackaton',
        registrationUrl: 'https://forms.example.com/inscripcion',
        dates: { create: [later, past, soon] },
        images: {
          create: [
            { position: 1, path: `/uploads/events/x/1-b.webp` },
            { position: 0, path: `/uploads/events/x/0-a.webp` },
          ],
        },
      });
      const caso = await report(event.id);

      const detail = await detailOf(caso.id);

      expect(detail.target).toEqual({
        type: 'EVENT',
        id: event.id,
        status: 'PUBLISHED',
        label: event.title,
        subject: null,
        isAnonymous: false,
        cover: '/uploads/events/x/0-a.webp',
        title: event.title,
        category: 'COMPETITION',
        faculty: facultySummary(),
        dates: [past, soon, later].map(({ startsAt, endsAt }) => ({
          startsAt: iso(startsAt),
          endsAt: endsAt && iso(endsAt),
        })),
        modality: 'HYBRID',
        place: 'Aula 15',
        onlineUrl: 'https://meet.example.com/hackaton',
        registrationUrl: 'https://forms.example.com/inscripcion',
        description: DESCRIPTION,
        images: [
          { path: '/uploads/events/x/0-a.webp', position: 0 },
          { path: '/uploads/events/x/1-b.webp', position: 1 },
        ],
        isFree: false,
        priceNote: null,
        capacity: null,
        audience: 'UNIVERSITY',
      });
      expect(detail.author).toMatchObject({
        hidden: false,
        id: author.id,
        displayName: 'Ana Pérez',
      });
      expect(JSON.stringify(detail)).not.toContain(author.email);
      expect(detail.viewer).toEqual({ canDecide: true, conflict: null });
    });

    it('«Casos queue row»: the queue and the author’s history name an evento caso by its title', async () => {
      const author = await createUser(prisma);
      const event = await seedEvent(author, { title: `Taller de Git ${tag}` });
      const admin = await createUser(prisma, 'ADMIN');
      const closed = await prisma.moderationCase.create({
        data: {
          kind: 'REPORTS',
          targetType: 'EVENT',
          eventId: event.id,
          targetAuthorId: author.id,
          status: 'CLOSED',
          closedAt: new Date(),
          decision: 'KEEP_VISIBLE',
          decidedById: admin.id,
        },
      });
      const open = await report(event.id);

      const queue = await get(modFI, '/moderation/cases');
      expect(queue.status).toBe(200);
      expect(
        Object.values(queue.body as Record<string, { caseId: string }[]>)
          .flat()
          .find((item) => item.caseId === open.id),
      ).toMatchObject({
        targetType: 'EVENT',
        targetId: event.id,
        label: `Taller de Git ${tag}`,
      });

      const file = await get(modFI, `/moderation/users/${author.id}`);
      expect(file.status).toBe(200);
      expect(file.body.openCases).toEqual([
        expect.objectContaining({ caseId: open.id, label: event.title }),
      ]);
      expect(file.body.timeline).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            type: 'CASE',
            caseId: closed.id,
            label: event.title,
          }),
        ]),
      );
    });

    it('gives a null cover for an evento without flyers', async () => {
      const event = await seedEvent(await createUser(prisma));
      const caso = await report(event.id);

      const detail = await detailOf(caso.id);

      expect(detail.target).toMatchObject({ id: event.id, cover: null });
    });

    it('still shows the full content of an evento hidden by ocultamiento preventivo', async () => {
      const author = await createUser(prisma);
      const event = await seedEvent(author, {
        onlineUrl: 'https://meet.example.com/oculto',
        images: {
          create: [{ position: 0, path: '/uploads/events/y/0-a.webp' }],
        },
      });
      const caso = await report(event.id, 'DATOS_PERSONALES');
      expect(
        (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
          .status,
      ).toBe('HIDDEN');

      const detail = await detailOf(caso.id);

      expect(detail.target).toMatchObject({
        status: 'HIDDEN',
        cover: '/uploads/events/y/0-a.webp',
        title: event.title,
        category: 'COMPETITION',
        faculty: facultySummary(),
        dates: [{ startsAt: expect.any(String), endsAt: null }],
        modality: 'IN_PERSON',
        place: 'Aula Magna',
        onlineUrl: 'https://meet.example.com/oculto',
        registrationUrl: null,
        description: DESCRIPTION,
      });
      expect(detail.author).toMatchObject({ hidden: false, id: author.id });
    });

    it('shows the shortened link of a revisión previa caso from POST /events as text', async () => {
      const author = await createUser(prisma);
      const startsAt = inDays(9);
      const response = await post(author, '/events', {
        title: `Taller de Git ${randomUUID().slice(0, 8)}`,
        description: DESCRIPTION,
        category: 'WORKSHOP',
        facultyId: faculty.id,
        audience: 'UNIVERSITY',
        modality: 'IN_PERSON',
        place: 'Aula 15',
        registrationUrl: 'https://bit.ly/abc',
        dates: [{ startsAt: iso(startsAt) }],
        confirmed: true,
      });
      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({ outcome: 'PENDING_REVIEW' });
      const caso = await prisma.moderationCase.findFirstOrThrow({
        where: {
          eventId: response.body.event.id as string,
          kind: 'PRIOR_REVIEW',
          status: 'OPEN',
        },
      });

      const detail = await detailOf(caso.id);

      expect(detail.target).toMatchObject({
        status: 'PENDING_REVIEW',
        cover: null,
        category: 'WORKSHOP',
        dates: [{ startsAt: iso(startsAt), endsAt: null }],
        registrationUrl: 'https://bit.ly/abc',
      });
    });

    it('still shows the content of a soft-deleted evento', async () => {
      const event = await seedEvent(await createUser(prisma));
      const caso = await report(event.id);
      await prisma.event.update({
        where: { id: event.id },
        data: { deletedAt: new Date() },
      });

      const detail = await detailOf(caso.id);

      expect(detail.target).toMatchObject({
        id: event.id,
        title: event.title,
        place: 'Aula Magna',
        dates: [{ startsAt: expect.any(String), endsAt: null }],
      });
    });

    it('keeps the detail of a material caso unchanged', async () => {
      const subject = await prisma.subject.create({
        data: {
          facultyId: faculty.id,
          name: `Materia ${randomUUID().slice(0, 6)}`,
        },
        select: { id: true, code: true, name: true },
      });
      const material = await prisma.material.create({
        data: {
          title: `Resumen ${randomUUID().slice(0, 6)}`,
          fileUrl: 'https://drive.example.com/eventos-cases',
          fileType: 'pdf',
          fileSize: BigInt(1000),
          authorId: (await createUser(prisma)).id,
          subjectId: subject.id,
          resourceType: 'OTRO',
        },
      });
      await post(await createUser(prisma), '/reports', {
        targetType: 'MATERIAL',
        targetId: material.id,
        reason: 'NO_RELACIONADO',
      }).expect(202);
      const caso = await prisma.moderationCase.findFirstOrThrow({
        where: { materialId: material.id },
      });

      const detail = await detailOf(caso.id);

      expect(detail.target).toEqual({
        type: 'MATERIAL',
        id: material.id,
        status: 'PUBLISHED',
        label: material.title,
        subject,
        isAnonymous: false,
        title: material.title,
        description: material.description,
        fileType: 'pdf',
        resourceType: 'OTRO',
        academicYear: material.academicYear,
        drivePreviewUrl: material.drivePreviewUrl,
      });
    });
  });

  describe('a suspensión that retires every published contribution', () => {
    const SUSPENSION_REASON = 'Cuenta de spam: publica avisos comerciales.';
    let admin: E2eUser;

    beforeAll(async () => {
      admin = await createUser(prisma, 'ADMIN');
    });

    async function suspend(userId: string, retireContributions: boolean) {
      await post(admin, `/moderation/users/${userId}/suspend`, {
        reason: SUSPENSION_REASON,
        duration: 'PERMANENT',
        retireContributions,
      }).expect(201);
    }

    const statusOf = async (id: string) =>
      (await prisma.event.findUniqueOrThrow({ where: { id } })).status;
    const casesOf = (eventId: string) =>
      prisma.moderationCase.findMany({ where: { eventId } });

    it('«Admin suspends a spam account and its content»: its published evento ends REMOVED with the reason, its pending and deleted ones are untouched', async () => {
      const author = await createUser(prisma);
      const published = await seedEvent(author);
      const pending = await seedEvent(author, { status: 'PENDING_REVIEW' });
      const deleted = await seedEvent(author, { deletedAt: new Date() });

      await suspend(author.id, true);

      expect(
        await prisma.event.findUniqueOrThrow({
          where: { id: published.id },
          select: { status: true, hiddenAt: true },
        }),
      ).toEqual({ status: 'REMOVED', hiddenAt: null });
      const [caso] = await casesOf(published.id);
      expect(await casesOf(published.id)).toHaveLength(1);
      expect(caso).toMatchObject({
        targetType: 'EVENT',
        targetAuthorId: author.id,
        status: 'CLOSED',
        decision: 'REMOVE',
        decidedById: admin.id,
        decisionReason: SUSPENSION_REASON,
      });
      expect(
        await prisma.moderationEvent.findMany({
          where: { eventId: published.id, action: 'REMOVED' },
          select: { actorId: true, caseId: true, reason: true, metadata: true },
        }),
      ).toEqual([
        {
          actorId: admin.id,
          caseId: caso.id,
          reason: SUSPENSION_REASON,
          metadata: { label: 'Evento' },
        },
      ]);
      const submissions = await get(author, '/me/submissions');
      expect(submissions.status).toBe(200);
      expect(
        (submissions.body as Array<{ id: string }>).find(
          (entry) => entry.id === published.id,
        ),
      ).toMatchObject({
        type: 'EVENT',
        status: 'REMOVED',
        reason: SUSPENSION_REASON,
        retiro: { caseId: caso.id, appealable: true },
      });

      expect(await statusOf(pending.id)).toBe('PENDING_REVIEW');
      expect(await casesOf(pending.id)).toEqual([]);
      expect(await statusOf(deleted.id)).toBe('PUBLISHED');
      expect(await casesOf(deleted.id)).toEqual([]);
    });

    it('leaves the evento PUBLISHED when the option is off', async () => {
      const author = await createUser(prisma);
      const published = await seedEvent(author);

      await suspend(author.id, false);

      expect(await statusOf(published.id)).toBe('PUBLISHED');
      expect(await casesOf(published.id)).toEqual([]);
    });
  });
});
