import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { PublicationStatus, ReportReason } from '../src/generated/prisma';
import { normalizeEventTitle } from '../src/modules/events/event-rules';
import { FI_UNJU_FACULTY_ID } from '../src/modules/institutions/institutions.constants';
import type { PrismaService } from '../src/prisma/prisma.service';
import {
  bearer,
  createE2eApp,
  createSubject,
  createUser,
  type E2eUser,
} from './support/e2e-app';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const inDays = (days: number) => new Date(Date.now() + days * DAY_MS);
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);
const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR_MS);

const NOT_AVAILABLE = 'La publicación no está disponible';

type SeedOptions = {
  status?: PublicationStatus;
  hiddenAt?: Date;
  deletedAt?: Date;
  dates?: { startsAt: Date; endsAt?: Date }[];
};

type ReportBody = {
  targetType?: string;
  targetId: string;
  reason: ReportReason;
  explanation?: string;
};

/**
 * Reportes on eventos (openspec moderation/cases «Reporting published content»).
 * Every account is older than 7 days and verified unless a test says otherwise,
 * so it counts towards ocultamiento preventivo.
 */
describe('POST /reports on an evento (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
  });

  afterAll(async () => {
    await app.close();
  });

  /** An evento written straight to the database, by default published with one fecha in 7 days. */
  async function seedEvent(author: E2eUser, options: SeedOptions = {}) {
    const title = `Charla de seguridad ${randomUUID().slice(0, 8)}`;
    const { dates = [{ startsAt: inDays(7) }], ...extra } = options;
    return prisma.event.create({
      data: {
        authorId: author.id,
        facultyId: FI_UNJU_FACULTY_ID,
        title,
        normalizedTitle: normalizeEventTitle(title),
        description:
          'Una charla abierta sobre seguridad informática para estudiantes de ingeniería.',
        category: 'TALK',
        audience: 'UNIVERSITY',
        modality: 'IN_PERSON',
        place: 'Aula Magna',
        ...extra,
        dates: {
          create: dates.map(({ startsAt, endsAt }) => ({
            startsAt,
            endsAt: endsAt ?? null,
          })),
        },
      },
    });
  }

  function report(user: E2eUser, body: ReportBody) {
    return request(app.getHttpServer())
      .post('/api/v1/reports')
      .set('Authorization', bearer(app, user))
      .send({ targetType: 'EVENT', ...body });
  }

  const reportsOf = (eventId: string) =>
    prisma.report.findMany({
      where: { eventId },
      orderBy: { createdAt: 'asc' },
    });
  const casesOf = (eventId: string) =>
    prisma.moderationCase.findMany({ where: { eventId } });
  const historyOf = (eventId: string) =>
    prisma.moderationEvent.findMany({ where: { eventId } });
  const eventRow = (id: string) =>
    prisma.event.findUniqueOrThrow({
      where: { id },
      select: { status: true, hiddenAt: true },
    });

  /** Nothing was written about the evento. */
  async function expectUntouched(eventId: string) {
    expect(await reportsOf(eventId)).toEqual([]);
    expect(await casesOf(eventId)).toEqual([]);
    expect(await historyOf(eventId)).toEqual([]);
  }

  describe('a report is recorded', () => {
    it('«Student reports an evento»: recorded in a new caso, the evento stays visible', async () => {
      const author = await createUser(prisma);
      const reporter = await createUser(prisma);
      const event = await seedEvent(author);

      const response = await report(reporter, {
        targetId: event.id,
        reason: 'NO_RELACIONADO',
      });

      expect(response.status).toBe(202);
      expect(response.body).toEqual({ status: 'RECEIVED' });
      const cases = await casesOf(event.id);
      expect(cases).toEqual([
        expect.objectContaining({
          kind: 'REPORTS',
          status: 'OPEN',
          targetType: 'EVENT',
          eventId: event.id,
          materialId: null,
          courseReviewId: null,
          examExperienceId: null,
          targetAuthorId: author.id,
          highPriority: false,
        }),
      ]);
      expect(await reportsOf(event.id)).toEqual([
        expect.objectContaining({
          caseId: cases[0].id,
          reporterId: reporter.id,
          reason: 'NO_RELACIONADO',
          explanation: null,
          status: 'OPEN',
          targetType: 'EVENT',
          eventId: event.id,
          materialId: null,
        }),
      ]);
      expect(await historyOf(event.id)).toEqual([]);
      expect(await eventRow(event.id)).toEqual({
        status: 'PUBLISHED',
        hiddenAt: null,
      });
    });

    it.each<[ReportReason, string | undefined]>([
      ['SPAM_O_REPETIDO', undefined],
      ['INSULTOS_O_ACOSO', undefined],
      ['POSIBLEMENTE_ENGANOSO', undefined],
      ['OTRO', 'El enlace de inscripción pide la contraseña del SIU.'],
    ])('takes the shared reason %s', async (reason, explanation) => {
      const author = await createUser(prisma);
      const reporter = await createUser(prisma);
      const event = await seedEvent(author);

      const response = await report(reporter, {
        targetId: event.id,
        reason,
        explanation,
      });

      expect(response.status).toBe(202);
      expect(response.body).toEqual({ status: 'RECEIVED' });
      expect(await reportsOf(event.id)).toEqual([
        expect.objectContaining({
          reporterId: reporter.id,
          reason,
          explanation: explanation ?? null,
          eventId: event.id,
        }),
      ]);
      expect(await eventRow(event.id)).toEqual({
        status: 'PUBLISHED',
        hiddenAt: null,
      });
    });

    it('joins the evento’s open caso instead of opening another', async () => {
      const author = await createUser(prisma);
      const first = await createUser(prisma);
      const second = await createUser(prisma);
      const event = await seedEvent(author);

      await report(first, { targetId: event.id, reason: 'SPAM_O_REPETIDO' });
      const response = await report(second, {
        targetId: event.id,
        reason: 'NO_RELACIONADO',
      });

      expect(response.status).toBe(202);
      const cases = await casesOf(event.id);
      expect(cases).toHaveLength(1);
      expect(
        (await reportsOf(event.id)).map((row) => [row.caseId, row.reporterId]),
      ).toEqual([
        [cases[0].id, first.id],
        [cases[0].id, second.id],
      ]);
      expect(await eventRow(event.id)).toEqual({
        status: 'PUBLISHED',
        hiddenAt: null,
      });
    });

    it('opens a new caso once the previous one is closed', async () => {
      const author = await createUser(prisma);
      const reporter = await createUser(prisma);
      const event = await seedEvent(author);
      const closed = await prisma.moderationCase.create({
        data: {
          kind: 'REPORTS',
          targetType: 'EVENT',
          eventId: event.id,
          targetAuthorId: author.id,
          status: 'CLOSED',
          closedAt: daysAgo(2),
          decision: 'KEEP_VISIBLE',
        },
      });

      const response = await report(reporter, {
        targetId: event.id,
        reason: 'NO_RELACIONADO',
      });

      expect(response.status).toBe(202);
      const open = await prisma.moderationCase.findMany({
        where: { eventId: event.id, status: 'OPEN' },
      });
      expect(open).toHaveLength(1);
      expect(open[0].id).not.toBe(closed.id);
      expect((await reportsOf(event.id))[0].caseId).toBe(open[0].id);
    });

    it('still takes reports once every fecha has passed', async () => {
      const author = await createUser(prisma);
      const reporter = await createUser(prisma);
      const event = await seedEvent(author, {
        dates: [{ startsAt: hoursAgo(30), endsAt: hoursAgo(28) }],
      });

      const response = await report(reporter, {
        targetId: event.id,
        reason: 'NO_RELACIONADO',
      });

      expect(response.status).toBe(202);
      expect(await reportsOf(event.id)).toHaveLength(1);
    });

    it('takes reports on an evento hidden more than 7 days without review, which is public again', async () => {
      const author = await createUser(prisma);
      const reporter = await createUser(prisma);
      const hiddenAt = daysAgo(8);
      const event = await seedEvent(author, { status: 'HIDDEN', hiddenAt });

      const response = await report(reporter, {
        targetId: event.id,
        reason: 'NO_RELACIONADO',
      });

      expect(response.status).toBe(202);
      expect(await reportsOf(event.id)).toHaveLength(1);
      expect(await eventRow(event.id)).toEqual({ status: 'HIDDEN', hiddenAt });
    });
  });

  describe('a report is refused', () => {
    it('«Author reports their own content»: their own evento', async () => {
      const author = await createUser(prisma);
      const event = await seedEvent(author);

      const response = await report(author, {
        targetId: event.id,
        reason: 'SPAM_O_REPETIDO',
      });

      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({
        statusCode: 403,
        message: 'No podés reportar tu propia publicación',
      });
      await expectUntouched(event.id);
    });

    it.each<[string, SeedOptions]>([
      ['waiting for revisión previa', { status: 'PENDING_REVIEW' }],
      ['rejected', { status: 'REJECTED' }],
      ['removed', { status: 'REMOVED' }],
      [
        'hidden less than 7 days ago',
        { status: 'HIDDEN', hiddenAt: daysAgo(1) },
      ],
      ['deleted by its author', { deletedAt: hoursAgo(1) }],
    ])('an evento %s, as not available', async (_label, options) => {
      const author = await createUser(prisma);
      const reporter = await createUser(prisma);
      const event = await seedEvent(author, options);

      const response = await report(reporter, {
        targetId: event.id,
        reason: 'SPAM_O_REPETIDO',
      });

      expect(response.status).toBe(404);
      expect(response.body).toMatchObject({
        statusCode: 404,
        message: NOT_AVAILABLE,
      });
      await expectUntouched(event.id);
      expect(await eventRow(event.id)).toEqual({
        status: options.status ?? 'PUBLISHED',
        hiddenAt: options.hiddenAt ?? null,
      });
    });

    it('an unknown evento, as not available', async () => {
      const reporter = await createUser(prisma);
      const id = randomUUID();

      const response = await report(reporter, {
        targetId: id,
        reason: 'SPAM_O_REPETIDO',
      });

      expect(response.status).toBe(404);
      expect(response.body).toMatchObject({
        statusCode: 404,
        message: NOT_AVAILABLE,
      });
      await expectUntouched(id);
    });

    it('«Second report from the same account»: refused, the first report unchanged', async () => {
      const author = await createUser(prisma);
      const reporter = await createUser(prisma);
      const event = await seedEvent(author);
      await report(reporter, {
        targetId: event.id,
        reason: 'OTRO',
        explanation: 'Es una venta de cursos pagos.',
      }).expect(202);
      const [first] = await reportsOf(event.id);

      const response = await report(reporter, {
        targetId: event.id,
        reason: 'SPAM_O_REPETIDO',
      });

      expect(response.status).toBe(409);
      expect(response.body).toMatchObject({
        statusCode: 409,
        message: 'Ya reportaste esta publicación',
      });
      expect(await reportsOf(event.id)).toEqual([first]);
      expect(await casesOf(event.id)).toHaveLength(1);
    });

    it.each<[string, string | undefined, string]>([
      ['without an explanation', undefined, 'Contá por qué lo reportás'],
      ['with more than 1000 characters', 'x'.repeat(1001), '1000'],
    ])('«otro motivo» %s', async (_label, explanation, mentions) => {
      const author = await createUser(prisma);
      const reporter = await createUser(prisma);
      const event = await seedEvent(author);

      const response = await report(reporter, {
        targetId: event.id,
        reason: 'OTRO',
        explanation,
      });

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ statusCode: 400 });
      expect(JSON.stringify(response.body.message)).toContain(mentions);
      await expectUntouched(event.id);
    });
  });

  describe('ocultamiento preventivo', () => {
    async function autoHidden(eventId: string) {
      const history = await historyOf(eventId);
      expect(history).toHaveLength(1);
      return history[0];
    }

    it('hides the evento on the third qualified reporter within 48 hours', async () => {
      const author = await createUser(prisma);
      const reporters = [
        await createUser(prisma),
        await createUser(prisma),
        await createUser(prisma),
      ];
      const event = await seedEvent(author);

      for (const [index, reporter] of reporters.entries()) {
        await report(reporter, {
          targetId: event.id,
          reason: 'NO_RELACIONADO',
        }).expect(202);
        if (index < 2) {
          expect(await eventRow(event.id)).toEqual({
            status: 'PUBLISHED',
            hiddenAt: null,
          });
        }
      }

      const row = await eventRow(event.id);
      expect(row.status).toBe('HIDDEN');
      expect(row.hiddenAt).toBeInstanceOf(Date);
      const [caso] = await casesOf(event.id);
      expect(await autoHidden(event.id)).toMatchObject({
        actorId: null,
        action: 'AUTO_HIDDEN',
        targetType: 'EVENT',
        eventId: event.id,
        materialId: null,
        targetUserId: author.id,
        caseId: caso.id,
        reason: '3 reportes en 48 h',
        metadata: { label: 'Evento' },
      });
    });

    it('hides the evento on one qualified report of personal data, and raises the caso’s priority', async () => {
      const author = await createUser(prisma);
      const reporter = await createUser(prisma);
      const event = await seedEvent(author);

      const response = await report(reporter, {
        targetId: event.id,
        reason: 'DATOS_PERSONALES',
      });

      expect(response.status).toBe(202);
      expect(response.body).toEqual({ status: 'RECEIVED' });
      const row = await eventRow(event.id);
      expect(row.status).toBe('HIDDEN');
      expect(row.hiddenAt).toBeInstanceOf(Date);
      const [caso] = await casesOf(event.id);
      expect(caso.highPriority).toBe(true);
      expect(await autoHidden(event.id)).toMatchObject({
        action: 'AUTO_HIDDEN',
        eventId: event.id,
        caseId: caso.id,
        reason: '1 reporte por datos personales',
      });
    });

    it('keeps the evento visible below the threshold: one report, or a third reporter who does not qualify', async () => {
      const author = await createUser(prisma);
      const event = await seedEvent(author);
      await report(await createUser(prisma), {
        targetId: event.id,
        reason: 'SPAM_O_REPETIDO',
      }).expect(202);
      expect(await eventRow(event.id)).toEqual({
        status: 'PUBLISHED',
        hiddenAt: null,
      });

      await report(await createUser(prisma), {
        targetId: event.id,
        reason: 'SPAM_O_REPETIDO',
      }).expect(202);
      const newAccount = await createUser(prisma, 'USER', {
        createdAt: daysAgo(2),
      });
      await report(newAccount, {
        targetId: event.id,
        reason: 'SPAM_O_REPETIDO',
      }).expect(202);

      expect(await reportsOf(event.id)).toHaveLength(3);
      expect(await eventRow(event.id)).toEqual({
        status: 'PUBLISHED',
        hiddenAt: null,
      });
      expect(await historyOf(event.id)).toEqual([]);
    });
  });

  it('shows the evento’s caso in the moderation queue and its detail', async () => {
    const admin = await createUser(prisma, 'ADMIN');
    const author = await createUser(prisma);
    const reporter = await createUser(prisma);
    const event = await seedEvent(author);
    await report(reporter, {
      targetId: event.id,
      reason: 'NO_RELACIONADO',
    }).expect(202);
    const [caso] = await casesOf(event.id);

    const queue = await request(app.getHttpServer())
      .get('/api/v1/moderation/cases')
      .set('Authorization', bearer(app, admin));
    expect(queue.status).toBe(200);
    const reported = (queue.body as { reported: Record<string, unknown>[] })
      .reported;
    expect(reported.find((item) => item.caseId === caso.id)).toMatchObject({
      kind: 'REPORTS',
      targetType: 'EVENT',
      targetId: event.id,
      label: event.title,
      subject: null,
      isAnonymous: false,
      targetStatus: 'PUBLISHED',
      reportCount: 1,
      topReason: 'NO_RELACIONADO',
    });

    const detail = await request(app.getHttpServer())
      .get(`/api/v1/moderation/cases/${caso.id}`)
      .set('Authorization', bearer(app, admin));
    expect(detail.status).toBe(200);
    expect(detail.body).toMatchObject({
      caseId: caso.id,
      target: {
        type: 'EVENT',
        id: event.id,
        status: 'PUBLISHED',
        label: event.title,
        subject: null,
        isAnonymous: false,
        title: event.title,
        faculty: { id: FI_UNJU_FACULTY_ID },
      },
      reports: [{ reason: 'NO_RELACIONADO', explanation: null }],
      author: { hidden: false, id: author.id },
      history: [],
    });
  });

  it('keeps reporting a material as before', async () => {
    const author = await createUser(prisma);
    const reporter = await createUser(prisma);
    const { id: subjectId } = await createSubject(prisma);
    const material = await prisma.material.create({
      data: {
        title: `Material ${randomUUID().slice(0, 6)}`,
        fileUrl: 'https://drive.example.com/e2e',
        fileType: 'pdf',
        fileSize: BigInt(1000),
        authorId: author.id,
        subjectId,
        resourceType: 'OTRO',
      },
    });

    const response = await report(reporter, {
      targetType: 'MATERIAL',
      targetId: material.id,
      reason: 'NO_RELACIONADO',
    });

    expect(response.status).toBe(202);
    expect(response.body).toEqual({ status: 'RECEIVED' });
    const caso = await prisma.moderationCase.findFirstOrThrow({
      where: { materialId: material.id },
    });
    expect(caso).toMatchObject({
      kind: 'REPORTS',
      status: 'OPEN',
      targetType: 'MATERIAL',
      eventId: null,
      targetAuthorId: author.id,
    });
    expect(
      await prisma.report.findMany({ where: { materialId: material.id } }),
    ).toEqual([
      expect.objectContaining({
        caseId: caso.id,
        reporterId: reporter.id,
        reason: 'NO_RELACIONADO',
        targetType: 'MATERIAL',
        eventId: null,
      }),
    ]);
  });
});
