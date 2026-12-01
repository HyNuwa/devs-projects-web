import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type {
  ModerationCaseKind,
  ModerationDecision,
  PublicationStatus,
} from '../src/generated/prisma';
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
const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR_MS);
const inDays = (days: number) => new Date(Date.now() + days * DAY_MS);
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);
const iso = (date: Date) => date.toISOString();

type Fecha = { startsAt: Date; endsAt?: Date };
type SeedOptions = {
  dates?: Fecha[];
  status?: PublicationStatus;
  reviewReason?: string;
  interestCount?: number;
  deletedAt?: Date;
};

type Entry = { type: string; id: string } & Record<string, unknown>;

/**
 * `GET /me/submissions` for eventos (openspec events/publishing «Authors manage
 * their eventos in Mis envíos»). Each probe uses a fresh account.
 */
describe('GET /me/submissions with eventos (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let moderator: E2eUser;

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
    moderator = await createUser(prisma, 'MODERATOR');
  });

  afterAll(async () => {
    await app.close();
  });

  const api = () => request(app.getHttpServer());

  async function submissionsOf(user: E2eUser) {
    const response = await api()
      .get('/api/v1/me/submissions')
      .set('Authorization', bearer(app, user));
    expect(response.status).toBe(200);
    return response.body as Entry[];
  }

  async function entryOf(user: E2eUser, id: string) {
    const entries = (await submissionsOf(user)).filter(
      (entry) => entry.id === id,
    );
    expect(entries).toHaveLength(1);
    return entries[0];
  }

  /** An evento written straight to the database, by default with one fecha in 7 days. */
  async function seedEvent(author: E2eUser, options: SeedOptions = {}) {
    const title = `Taller de Git ${randomUUID().slice(0, 8)}`;
    const { dates = [{ startsAt: inDays(7) }], ...extra } = options;
    const event = await prisma.event.create({
      data: {
        authorId: author.id,
        facultyId: FI_UNJU_FACULTY_ID,
        title,
        normalizedTitle: normalizeEventTitle(title),
        description:
          'Un taller práctico para aprender ramas, merges y pull requests con Git.',
        category: 'WORKSHOP',
        audience: 'UNIVERSITY',
        modality: 'IN_PERSON',
        place: 'Aula 15',
        ...extra,
        dates: {
          create: dates.map(({ startsAt, endsAt }) => ({
            startsAt,
            endsAt: endsAt ?? null,
          })),
        },
      },
    });
    return { ...event, firstFecha: dates[0].startsAt };
  }

  /** A closed caso about the evento, as group 3 decisions will write it. */
  function closedCase(
    author: E2eUser,
    eventId: string,
    kind: ModerationCaseKind,
    decision: ModerationDecision,
    closedAt: Date,
    decisionReason: string | null = null,
  ) {
    return prisma.moderationCase.create({
      data: {
        kind,
        targetType: 'EVENT',
        eventId,
        targetAuthorId: author.id,
        status: 'CLOSED',
        openedAt: new Date(closedAt.getTime() - HOUR_MS),
        closedAt,
        decision,
        decidedById: moderator.id,
        decisionReason,
      },
    });
  }

  /**
   * The whole entry of a published evento whose first fecha is its first upcoming
   * one, which only `overrides` changes.
   */
  function eventEntry(
    event: {
      id: string;
      title: string;
      createdAt: Date;
      updatedAt: Date;
      firstFecha?: Date;
    },
    overrides: Record<string, unknown> = {},
  ) {
    return {
      type: 'EVENT',
      id: event.id,
      title: event.title,
      subject: null,
      isAnonymous: false,
      status: 'PUBLISHED',
      reason: null,
      statusChangedAt: iso(event.updatedAt),
      createdAt: iso(event.createdAt),
      canResubmit: false,
      retiro: null,
      event: {
        firstUpcomingAt: event.firstFecha ? iso(event.firstFecha) : null,
        interestCount: 0,
      },
      ...overrides,
    };
  }

  describe('first upcoming fecha', () => {
    it('is the earliest fecha still upcoming, whatever order the fechas were sent in', async () => {
      const author = await createUser(prisma);
      const soon = inDays(3);
      const event = await seedEvent(author, {
        dates: [
          { startsAt: inDays(9) },
          { startsAt: hoursAgo(50), endsAt: hoursAgo(48) },
          { startsAt: soon },
        ],
      });

      expect(await entryOf(author, event.id)).toEqual(
        eventEntry(event, {
          event: { firstUpcomingAt: iso(soon), interestCount: 0 },
        }),
      );
    });

    it('keeps a fecha without an end that started 2 hours ago', async () => {
      const author = await createUser(prisma);
      const started = hoursAgo(2);
      const event = await seedEvent(author, {
        dates: [{ startsAt: inDays(5) }, { startsAt: started }],
      });

      expect(await entryOf(author, event.id)).toEqual(
        eventEntry(event, {
          event: { firstUpcomingAt: iso(started), interestCount: 0 },
        }),
      );
    });

    it('is null when every fecha has passed', async () => {
      const author = await createUser(prisma);
      const event = await seedEvent(author, {
        dates: [
          { startsAt: hoursAgo(50), endsAt: hoursAgo(48) },
          { startsAt: hoursAgo(4) },
          { startsAt: hoursAgo(3), endsAt: hoursAgo(1) },
        ],
      });

      expect(await entryOf(author, event.id)).toEqual(
        eventEntry(event, {
          event: { firstUpcomingAt: null, interestCount: 0 },
        }),
      );
    });
  });

  it('shows the Me interesa count', async () => {
    const author = await createUser(prisma);
    const event = await seedEvent(author, { interestCount: 3 });

    expect(await entryOf(author, event.id)).toEqual(
      eventEntry(event, {
        event: { firstUpcomingAt: iso(event.firstFecha), interestCount: 3 },
      }),
    );
  });

  describe('status with its reason', () => {
    it('«Evento waiting for review»: En revisión previa, with the reason code', async () => {
      const author = await createUser(prisma);
      const startsAt = inDays(6);
      const response = await api()
        .post('/api/v1/events')
        .set('Authorization', bearer(app, author))
        .send({
          title: `Taller de Git ${randomUUID().slice(0, 8)}`,
          description:
            'Un taller práctico para aprender ramas, merges y pull requests con Git.',
          category: 'WORKSHOP',
          facultyId: FI_UNJU_FACULTY_ID,
          audience: 'UNIVERSITY',
          modality: 'IN_PERSON',
          place: 'Aula 15',
          registrationUrl: 'https://bit.ly/abc',
          dates: [{ startsAt: iso(startsAt) }],
          confirmed: true,
        });
      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        outcome: 'PENDING_REVIEW',
        reason: 'URL_SHORTENER',
      });
      const id = response.body.event.id as string;
      const event = await prisma.event.findUniqueOrThrow({ where: { id } });
      const priorReview = await prisma.moderationCase.findFirstOrThrow({
        where: { eventId: id, kind: 'PRIOR_REVIEW' },
      });

      expect(await entryOf(author, id)).toEqual(
        eventEntry(event, {
          status: 'PENDING_REVIEW',
          reason: 'URL_SHORTENER',
          statusChangedAt: iso(priorReview.openedAt),
          event: { firstUpcomingAt: iso(startsAt), interestCount: 0 },
        }),
      );
    });

    it('Rechazado: the reason moderation gave, never who decided', async () => {
      const author = await createUser(prisma);
      const event = await seedEvent(author, {
        status: 'REJECTED',
        reviewReason: 'URL_SHORTENER',
      });
      const rejectedAt = hoursAgo(5);
      await closedCase(
        author,
        event.id,
        'PRIOR_REVIEW',
        'REJECT',
        rejectedAt,
        'El enlace acortado no lleva a la inscripción.',
      );

      const entries = await submissionsOf(author);

      expect(entries).toEqual([
        eventEntry(event, {
          status: 'REJECTED',
          reason: 'El enlace acortado no lleva a la inscripción.',
          statusChangedAt: iso(rejectedAt),
        }),
      ]);
      expect(JSON.stringify(entries)).not.toContain(moderator.id);
    });

    it('Retirado: the latest retiro reason and its appealable retiro block', async () => {
      const author = await createUser(prisma);
      const event = await seedEvent(author, { status: 'REMOVED' });
      const firstRetiro = await closedCase(
        author,
        event.id,
        'REPORTS',
        'REMOVE',
        daysAgo(20),
        'Spam.',
      );
      await prisma.moderationCase.update({
        where: { id: firstRetiro.id },
        data: { revertedAt: daysAgo(18) },
      });
      const removedAt = daysAgo(2);
      const retiro = await closedCase(
        author,
        event.id,
        'REPORTS',
        'REMOVE',
        removedAt,
        'No es un evento de la vida universitaria.',
      );

      const entries = await submissionsOf(author);

      expect(entries).toEqual([
        eventEntry(event, {
          status: 'REMOVED',
          reason: 'No es un evento de la vida universitaria.',
          statusChangedAt: iso(removedAt),
          retiro: {
            caseId: retiro.id,
            decidedAt: iso(removedAt),
            appealable: true,
            appealDeadline: iso(new Date(removedAt.getTime() + 14 * DAY_MS)),
            appeal: null,
          },
        }),
      ]);
      expect(JSON.stringify(entries)).not.toContain(moderator.id);
    });

    it('Retirado and appealed: the appeal answer, never who reviewed it', async () => {
      const author = await createUser(prisma);
      const reviewer = await createUser(prisma, 'MODERATOR');
      const event = await seedEvent(author, { status: 'REMOVED' });
      const removedAt = daysAgo(3);
      const retiro = await closedCase(
        author,
        event.id,
        'REPORTS',
        'REMOVE',
        removedAt,
        'Datos personales en el flyer.',
      );
      const answeredAt = daysAgo(1);
      await prisma.appeal.create({
        data: {
          appellantId: author.id,
          kind: 'RETIRO',
          caseId: retiro.id,
          explanation: 'El teléfono es de la secretaría.',
          status: 'REJECTED',
          decidedById: moderator.id,
          reviewerId: reviewer.id,
          answer: 'Es un teléfono personal.',
          answeredAt,
        },
      });

      const entries = await submissionsOf(author);

      expect(entries).toEqual([
        eventEntry(event, {
          status: 'REMOVED',
          reason: 'Datos personales en el flyer.',
          statusChangedAt: iso(removedAt),
          retiro: {
            caseId: retiro.id,
            decidedAt: iso(removedAt),
            appealable: false,
            appealDeadline: null,
            appeal: {
              status: 'REJECTED',
              answer: 'Es un teléfono personal.',
              answeredAt: iso(answeredAt),
            },
          },
        }),
      ]);
      expect(JSON.stringify(entries)).not.toContain(moderator.id);
      expect(JSON.stringify(entries)).not.toContain(reviewer.id);
    });

    it('Publicado after revisión previa: changed when it was approved', async () => {
      const author = await createUser(prisma);
      const event = await seedEvent(author, { reviewReason: 'URL_SHORTENER' });
      const approvedAt = hoursAgo(2);
      await closedCase(author, event.id, 'PRIOR_REVIEW', 'APPROVE', approvedAt);

      expect(await entryOf(author, event.id)).toEqual(
        eventEntry(event, { statusChangedAt: iso(approvedAt) }),
      );
    });

    it('Publicado after its retiro was undone: changed when it was restored', async () => {
      const author = await createUser(prisma);
      const event = await seedEvent(author);
      const retiro = await closedCase(
        author,
        event.id,
        'REPORTS',
        'REMOVE',
        daysAgo(3),
        'Spam.',
      );
      const restoredAt = daysAgo(1);
      await prisma.moderationCase.update({
        where: { id: retiro.id },
        data: { revertedAt: restoredAt },
      });

      expect(await entryOf(author, event.id)).toEqual(
        eventEntry(event, { statusChangedAt: iso(restoredAt) }),
      );
    });

    it('Oculto: no reason', async () => {
      const author = await createUser(prisma);
      const event = await seedEvent(author, { status: 'HIDDEN' });

      expect(await entryOf(author, event.id)).toEqual(
        eventEntry(event, { status: 'HIDDEN' }),
      );
    });
  });

  describe('what is listed', () => {
    it('leaves out deleted eventos and eventos of other accounts', async () => {
      const author = await createUser(prisma);
      const other = await createUser(prisma);
      const kept = await seedEvent(author);
      await seedEvent(author, { deletedAt: hoursAgo(1) });
      await seedEvent(other);

      expect(await submissionsOf(author)).toEqual([eventEntry(kept)]);
    });

    it('drops an evento once its author deletes it', async () => {
      const author = await createUser(prisma);
      const event = await seedEvent(author);
      expect(await submissionsOf(author)).toHaveLength(1);

      await api()
        .delete(`/api/v1/events/${event.id}`)
        .set('Authorization', bearer(app, author))
        .expect(204);

      expect(await submissionsOf(author)).toEqual([]);
    });

    it('mixes eventos with the other contributions, newest first', async () => {
      const author = await createUser(prisma);
      const subject = await createSubject(prisma);
      const review = await prisma.courseReview.create({
        data: {
          userId: author.id,
          subjectId: subject.id,
          recommendation: 2,
          isAnonymous: true,
          comment: 'Reseña e2e',
          createdAt: daysAgo(1),
        },
      });
      const event = await seedEvent(author);

      expect(
        (await submissionsOf(author)).map((entry) => [entry.type, entry.id]),
      ).toEqual([
        ['EVENT', event.id],
        ['COURSE_REVIEW', review.id],
      ]);
    });
  });

  it('refuses to resubmit a rejected evento in Spanish, pointing to the edit, and changes nothing', async () => {
    const author = await createUser(prisma);
    const event = await seedEvent(author, {
      status: 'REJECTED',
      reviewReason: 'Falta el aula.',
    });

    const response = await api()
      .post(`/api/v1/me/submissions/EVENT/${event.id}/resubmit`)
      .set('Authorization', bearer(app, author));

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      statusCode: 400,
      message:
        'Los eventos no se reenvían desde acá: editá el evento y guardalo para mandarlo de nuevo a revisión.',
    });
    expect(
      await prisma.event.findUniqueOrThrow({
        where: { id: event.id },
        select: { status: true, reviewReason: true, updatedAt: true },
      }),
    ).toEqual({
      status: 'REJECTED',
      reviewReason: 'Falta el aula.',
      updatedAt: event.updatedAt,
    });
    expect(
      await prisma.moderationCase.count({ where: { eventId: event.id } }),
    ).toBe(0);
  });

  it('keeps a reseña entry as it was, with event null', async () => {
    const author = await createUser(prisma);
    const { id: subjectId } = await createSubject(prisma);
    const review = await prisma.courseReview.create({
      data: {
        userId: author.id,
        subjectId,
        recommendation: 2,
        isAnonymous: true,
        comment: 'Reseña e2e',
        publicationStatus: 'REJECTED',
        authorFacingReason: 'Tapá los nombres y volvé a enviarla.',
      },
      include: { subject: { select: { id: true, code: true, name: true } } },
    });

    expect(await submissionsOf(author)).toEqual([
      {
        type: 'COURSE_REVIEW',
        id: review.id,
        title: 'Reseña de cursada',
        subject: review.subject,
        isAnonymous: true,
        status: 'REJECTED',
        reason: 'Tapá los nombres y volvé a enviarla.',
        statusChangedAt: iso(review.statusChangedAt),
        createdAt: iso(review.createdAt),
        canResubmit: true,
        retiro: null,
        event: null,
      },
    ]);
  });
});
