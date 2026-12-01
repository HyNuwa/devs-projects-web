import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type {
  ModerationEventAction,
  PublicationStatus,
  ReportReason,
} from '../src/generated/prisma';
import { normalizeEventTitle } from '../src/modules/events/event-rules';
import type { PrismaService } from '../src/prisma/prisma.service';
import {
  bearer,
  createE2eApp,
  createUser,
  type E2eUser,
} from './support/e2e-app';

const DAY_MS = 24 * 3_600_000;
const inDays = (days: number) => new Date(Date.now() + days * DAY_MS);
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);
const iso = (date: Date) => date.toISOString();

const DESCRIPTION =
  'Una charla abierta sobre seguridad informática para estudiantes de ingeniería.';
const RETIRO_REASON = 'Es publicidad, no un evento de la vida universitaria.';
const RESTORE_REASON = 'Revisado: es una charla abierta de la facultad.';
const REJECT_REASON = 'El enlace acortado no deja ver a dónde lleva.';

type Faculty = 'FI' | 'FCE';
type Queue = Record<
  'vencidos' | 'hidden' | 'priorReview' | 'reported',
  { caseId: string }[]
>;
type HistoryItem = {
  id: string;
  action: ModerationEventAction;
  target: { type: string; id: string | null; label: string | null } | null;
  caseId: string | null;
};
type ListedAppeal = {
  id: string;
  canAnswer: boolean;
  decision: { kind: string; label: string | null };
};
type Entry = { type: string; id: string } & Record<string, unknown>;

/**
 * Evento casos within the alcance de moderación (openspec moderation/scope
 * «Facultad of a caso»), and the decisions, appeals and history on them
 * (moderation/cases, moderation/appeals). FI and FCE are two facultades of a
 * universidad of this file, so no other file's moderator covers them.
 */
describe('Moderation of evento casos (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());

  const tag = randomUUID().slice(0, 6).toUpperCase();
  let universityId: string;
  const faculties: Record<Faculty, string> = { FI: '', FCE: '' };
  let modFI: E2eUser;
  let secondFI: E2eUser;
  let modFCE: E2eUser;
  let admin: E2eUser;
  let superadmin: E2eUser;

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
    ({ id: universityId } = await prisma.university.create({
      data: { name: `Universidad eventos ${tag}`, shortName: `UE${tag}` },
      select: { id: true },
    }));
    for (const key of ['FI', 'FCE'] as const) {
      faculties[key] = (
        await prisma.faculty.create({
          data: {
            universityId,
            name: `Facultad ${key} ${tag}`,
            shortName: key,
          },
          select: { id: true },
        })
      ).id;
    }
    const covering = (key: Faculty) =>
      createUser(prisma, 'MODERATOR', {}, { faculties: [faculties[key]] });
    modFI = await covering('FI');
    secondFI = await covering('FI');
    modFCE = await covering('FCE');
    admin = await createUser(prisma, 'ADMIN');
    superadmin = await createUser(prisma, 'SUPERADMIN');
  });

  afterAll(async () => {
    // moderation_events is append-only: its rows stay, as in every history test.
    const ids = Object.values(faculties);
    // Casos, reportes and appeals go with their evento or material.
    await prisma.event.deleteMany({ where: { facultyId: { in: ids } } });
    await prisma.material.deleteMany({
      where: { subject: { facultyId: { in: ids } } },
    });
    await prisma.subject.deleteMany({ where: { facultyId: { in: ids } } });
    await prisma.moderatorScope.deleteMany({
      where: { facultyId: { in: ids } },
    });
    await prisma.faculty.deleteMany({ where: { universityId } });
    await prisma.university.delete({ where: { id: universityId } });
    await app.close();
  });

  const get = (
    user: E2eUser,
    path: string,
    query: Record<string, string> = {},
  ) =>
    http()
      .get(`/api/v1${path}`)
      .query(query)
      .set('Authorization', bearer(app, user));
  const post = (user: E2eUser, path: string, body: object) =>
    http()
      .post(`/api/v1${path}`)
      .set('Authorization', bearer(app, user))
      .send(body);
  const decide = (user: E2eUser, caseId: string, body: object) =>
    post(user, `/moderation/cases/${caseId}/decision`, body);

  const startsAt = inDays(7);

  /** An evento written straight to the database, published by default. */
  async function seedEvent(
    author: E2eUser,
    faculty: Faculty,
    extra: { status?: PublicationStatus } = {},
  ) {
    const title = `Charla de seguridad ${randomUUID().slice(0, 8)}`;
    return prisma.event.create({
      data: {
        authorId: author.id,
        facultyId: faculties[faculty],
        title,
        normalizedTitle: normalizeEventTitle(title),
        description: DESCRIPTION,
        category: 'TALK',
        audience: 'UNIVERSITY',
        modality: 'IN_PERSON',
        place: 'Aula Magna',
        ...extra,
        dates: { create: [{ startsAt }] },
      },
    });
  }

  /** A published evento with the open caso a report through the API opened. */
  async function reported(
    faculty: Faculty,
    reason: ReportReason = 'NO_RELACIONADO',
  ) {
    const author = await createUser(prisma);
    const event = await seedEvent(author, faculty);
    await post(await createUser(prisma), '/reports', {
      targetType: 'EVENT',
      targetId: event.id,
      reason,
    }).expect(202);
    const caso = await prisma.moderationCase.findFirstOrThrow({
      where: { eventId: event.id, status: 'OPEN' },
    });
    return { author, event, caso };
  }

  /** An evento published through the API that waits for revisión previa. */
  async function heldForReview(faculty: Faculty) {
    const author = await createUser(prisma);
    const response = await post(author, '/events', {
      title: `Taller de Git ${randomUUID().slice(0, 8)}`,
      description: DESCRIPTION,
      category: 'WORKSHOP',
      facultyId: faculties[faculty],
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
    const eventId = response.body.event.id as string;
    const caso = await prisma.moderationCase.findFirstOrThrow({
      where: { eventId, kind: 'PRIOR_REVIEW', status: 'OPEN' },
    });
    return { author, eventId, caso };
  }

  async function queueIds(user: E2eUser, query: Record<string, string> = {}) {
    const response = await get(user, '/moderation/cases', query);
    expect(response.status).toBe(200);
    return Object.values(response.body as Queue)
      .flat()
      .map((item) => item.caseId);
  }

  async function entryOf(user: E2eUser, id: string) {
    const response = await get(user, '/me/submissions');
    expect(response.status).toBe(200);
    const entries = (response.body as Entry[]).filter(
      (entry) => entry.id === id,
    );
    expect(entries).toHaveLength(1);
    return entries[0];
  }

  /** Every page of the history for `query`. */
  async function historyItems(user: E2eUser, query: Record<string, string>) {
    const items: HistoryItem[] = [];
    let cursor: string | null = null;
    do {
      const response = await get(user, '/moderation/history', {
        ...query,
        ...(cursor ? { cursor } : {}),
      });
      expect(response.status).toBe(200);
      items.push(...(response.body.items as HistoryItem[]));
      cursor = response.body.nextCursor as string | null;
    } while (cursor);
    return items;
  }

  const eventRow = (id: string) =>
    prisma.event.findUniqueOrThrow({
      where: { id },
      select: { status: true, hiddenAt: true, facultyId: true },
    });
  const caseRow = (id: string) =>
    prisma.moderationCase.findUniqueOrThrow({ where: { id } });
  const rowsOf = (eventId: string, action: ModerationEventAction) =>
    prisma.moderationEvent.findMany({ where: { eventId, action } });

  /** The content columns every history row about the evento carries. */
  const aboutEvent = (eventId: string) => ({
    targetType: 'EVENT',
    eventId,
    materialId: null,
    courseReviewId: null,
    examExperienceId: null,
  });

  async function retire(caseId: string, extra: object = {}) {
    const response = await decide(modFI, caseId, {
      decision: 'REMOVE',
      reason: RETIRO_REASON,
      ...extra,
    });
    expect(response.status).toBe(201);
    return response;
  }

  /** A material of a materia of `faculty`, by `author`. */
  async function seedMaterial(
    author: E2eUser,
    faculty: Faculty,
    publicationStatus: PublicationStatus = 'PUBLISHED',
  ) {
    const subject = await prisma.subject.create({
      data: {
        facultyId: faculties[faculty],
        name: `Materia ${randomUUID().slice(0, 6)}`,
      },
      select: { id: true },
    });
    return prisma.material.create({
      data: {
        title: `Resumen ${randomUUID().slice(0, 6)}`,
        fileUrl: 'https://drive.example.com/eventos-moderation',
        fileType: 'pdf',
        fileSize: BigInt(1000),
        authorId: author.id,
        subjectId: subject.id,
        resourceType: 'OTRO',
        publicationStatus,
      },
    });
  }

  describe('«Facultad of a caso» for eventos', () => {
    it('«Evento caso»: an FI moderator sees the FI evento caso in the queue and its detail', async () => {
      const { author, event, caso } = await reported('FI');

      expect(await queueIds(modFI)).toContain(caso.id);
      const detail = await get(modFI, `/moderation/cases/${caso.id}`);
      expect(detail.status).toBe(200);
      expect(detail.body).toMatchObject({
        caseId: caso.id,
        target: {
          type: 'EVENT',
          id: event.id,
          label: event.title,
          faculty: { id: faculties.FI },
        },
        author: { hidden: false, id: author.id },
      });
    });

    it('«Evento caso»: an FCE moderator does not see it, and gets not found on its detail and on a decision', async () => {
      const { event, caso } = await reported('FI');

      expect(await queueIds(modFCE)).not.toContain(caso.id);
      const answer = ({
        statusCode,
        error,
        message,
      }: Record<string, unknown>) => ({ statusCode, error, message });
      const missing = await get(modFCE, `/moderation/cases/${randomUUID()}`);
      const other = await get(modFCE, `/moderation/cases/${caso.id}`);
      expect(other.status).toBe(404);
      expect(answer(other.body)).toEqual(answer(missing.body));
      const decision = await decide(modFCE, caso.id, {
        decision: 'REMOVE',
        reason: RETIRO_REASON,
      });
      expect(decision.status).toBe(404);

      expect(await eventRow(event.id)).toMatchObject({
        status: 'PUBLISHED',
        hiddenAt: null,
      });
      expect(await caseRow(caso.id)).toMatchObject({
        status: 'OPEN',
        decision: null,
        decisionReason: null,
        closedAt: null,
      });
      expect(
        await prisma.moderationEvent.count({ where: { eventId: event.id } }),
      ).toBe(0);
    });

    it('an FCE moderator sees the FCE evento caso and an FI moderator does not', async () => {
      const { caso } = await reported('FCE');

      expect(await queueIds(modFCE)).toContain(caso.id);
      expect(await queueIds(modFI)).not.toContain(caso.id);
      expect((await get(modFI, `/moderation/cases/${caso.id}`)).status).toBe(
        404,
      );
    });

    it('admins and superadmins see the evento casos of every facultad, and filter by one', async () => {
      const fi = await reported('FI');
      const fce = await reported('FCE');

      for (const viewer of [admin, superadmin]) {
        expect(await queueIds(viewer)).toEqual(
          expect.arrayContaining([fi.caso.id, fce.caso.id]),
        );
        for (const { caso } of [fi, fce]) {
          expect(
            (await get(viewer, `/moderation/cases/${caso.id}`)).status,
          ).toBe(200);
        }
      }
      const onlyFce = await queueIds(admin, { facultyId: faculties.FCE });
      expect(onlyFce).toContain(fce.caso.id);
      expect(onlyFce).not.toContain(fi.caso.id);
    });

    it('«Evento moved to another facultad»: the open caso belongs to FCE once the author edits the evento', async () => {
      const { author, event, caso } = await reported('FI');
      expect(await queueIds(modFI)).toContain(caso.id);
      expect(await queueIds(modFCE)).not.toContain(caso.id);

      const edit = await http()
        .patch(`/api/v1/events/${event.id}`)
        .set('Authorization', bearer(app, author))
        .send({
          title: event.title,
          description: event.description,
          category: event.category,
          facultyId: faculties.FCE,
          audience: event.audience,
          modality: event.modality,
          place: event.place,
          dates: [{ startsAt: iso(startsAt) }],
          confirmed: true,
        });

      expect(edit.status).toBe(200);
      expect((await eventRow(event.id)).facultyId).toBe(faculties.FCE);
      expect(await queueIds(modFCE)).toContain(caso.id);
      expect(await queueIds(modFI)).not.toContain(caso.id);
      const detail = await get(modFCE, `/moderation/cases/${caso.id}`);
      expect(detail.status).toBe(200);
      expect(detail.body).toMatchObject({
        target: { faculty: { id: faculties.FCE } },
      });
      expect((await get(modFI, `/moderation/cases/${caso.id}`)).status).toBe(
        404,
      );
      const cases = await prisma.moderationCase.findMany({
        where: { eventId: event.id },
      });
      expect(cases).toEqual([
        expect.objectContaining({ id: caso.id, status: 'OPEN' }),
      ]);
    });

    it('keeps a material caso in the facultad of its materia', async () => {
      const author = await createUser(prisma);
      const material = await seedMaterial(author, 'FI');
      await post(await createUser(prisma), '/reports', {
        targetType: 'MATERIAL',
        targetId: material.id,
        reason: 'NO_RELACIONADO',
      }).expect(202);
      const caso = await prisma.moderationCase.findFirstOrThrow({
        where: { materialId: material.id },
      });

      expect(await queueIds(modFI)).toContain(caso.id);
      expect(await queueIds(modFCE)).not.toContain(caso.id);
      expect((await get(modFCE, `/moderation/cases/${caso.id}`)).status).toBe(
        404,
      );
    });
  });

  describe('decisions on an evento caso', () => {
    it('retiro: the evento is REMOVED, the caso closes with its reason, and Mis envíos offers the appeal', async () => {
      // A report for personal data hides the evento first.
      const { author, event, caso } = await reported('FI', 'DATOS_PERSONALES');
      expect((await eventRow(event.id)).status).toBe('HIDDEN');

      const response = await retire(caso.id);

      expect(response.body).toEqual({
        caseId: caso.id,
        decision: 'REMOVE',
        status: 'REMOVED',
      });
      expect(await eventRow(event.id)).toMatchObject({
        status: 'REMOVED',
        hiddenAt: null,
      });
      const closed = await caseRow(caso.id);
      expect(closed).toMatchObject({
        status: 'CLOSED',
        decision: 'REMOVE',
        decisionReason: RETIRO_REASON,
        decidedById: modFI.id,
        targetAuthorId: author.id,
        revertedAt: null,
      });
      expect(closed.closedAt).toBeInstanceOf(Date);
      expect(
        await prisma.report.findMany({
          where: { caseId: caso.id },
          select: { status: true },
        }),
      ).toEqual([{ status: 'CONFIRMED' }]);
      expect(await rowsOf(event.id, 'REMOVED')).toEqual([
        expect.objectContaining({
          ...aboutEvent(event.id),
          actorId: modFI.id,
          targetUserId: author.id,
          caseId: caso.id,
          reason: RETIRO_REASON,
          metadata: { label: 'Evento' },
        }),
      ]);
      expect(await entryOf(author, event.id)).toMatchObject({
        type: 'EVENT',
        status: 'REMOVED',
        reason: RETIRO_REASON,
        retiro: {
          caseId: caso.id,
          decidedAt: iso(closed.closedAt!),
          appealable: true,
          appealDeadline: iso(
            new Date(closed.closedAt!.getTime() + 14 * DAY_MS),
          ),
          appeal: null,
        },
      });
    });

    it('retiro with «Advertir también»: the advertencia is recorded on the evento', async () => {
      const { author, event, caso } = await reported('FI');

      await retire(caso.id, { warn: true });

      expect(
        await prisma.sanction.findMany({
          where: { userId: author.id, caseId: caso.id },
          select: { type: true, reason: true, appliedById: true },
        }),
      ).toEqual([
        { type: 'WARNING', reason: RETIRO_REASON, appliedById: modFI.id },
      ]);
      expect(await rowsOf(event.id, 'WARNED')).toEqual([
        expect.objectContaining({
          ...aboutEvent(event.id),
          actorId: modFI.id,
          targetUserId: author.id,
          caseId: caso.id,
        }),
      ]);
    });

    it('restore: a retired evento is published again, and the retiro is undone', async () => {
      const { author, event, caso } = await reported('FI');
      await retire(caso.id);

      const unexplained = await decide(secondFI, caso.id, {
        decision: 'RESTORE',
      });
      expect(unexplained.status).toBe(400);
      expect((await eventRow(event.id)).status).toBe('REMOVED');

      const response = await decide(secondFI, caso.id, {
        decision: 'RESTORE',
        reason: RESTORE_REASON,
      });

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        caseId: caso.id,
        decision: 'RESTORE',
        status: 'PUBLISHED',
      });
      expect(await eventRow(event.id)).toMatchObject({
        status: 'PUBLISHED',
        hiddenAt: null,
      });
      const restored = await caseRow(caso.id);
      expect(restored).toMatchObject({
        status: 'CLOSED',
        decision: 'REMOVE',
        decisionReason: RETIRO_REASON,
      });
      expect(restored.closedAt).toBeInstanceOf(Date);
      expect(restored.revertedAt).toBeInstanceOf(Date);
      expect(await rowsOf(event.id, 'RESTORED')).toEqual([
        expect.objectContaining({
          ...aboutEvent(event.id),
          actorId: secondFI.id,
          targetUserId: author.id,
          caseId: caso.id,
          reason: RESTORE_REASON,
          metadata: { label: 'Evento' },
        }),
      ]);
      expect(await entryOf(author, event.id)).toMatchObject({
        status: 'PUBLISHED',
      });
    });

    it('approve: the revisión previa caso opened on publish publishes the evento', async () => {
      const { author, eventId, caso } = await heldForReview('FI');
      expect(await queueIds(modFI)).toContain(caso.id);
      expect(await queueIds(modFCE)).not.toContain(caso.id);
      expect(
        (await decide(modFCE, caso.id, { decision: 'APPROVE' })).status,
      ).toBe(404);

      const response = await decide(modFI, caso.id, { decision: 'APPROVE' });

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        caseId: caso.id,
        decision: 'APPROVE',
        status: 'PUBLISHED',
      });
      expect(await eventRow(eventId)).toMatchObject({
        status: 'PUBLISHED',
        hiddenAt: null,
      });
      const closed = await caseRow(caso.id);
      expect(closed).toMatchObject({
        status: 'CLOSED',
        decision: 'APPROVE',
        decisionReason: null,
        decidedById: modFI.id,
      });
      expect(closed.closedAt).toBeInstanceOf(Date);
      expect(await rowsOf(eventId, 'PRIOR_REVIEW_APPROVED')).toEqual([
        expect.objectContaining({
          ...aboutEvent(eventId),
          actorId: modFI.id,
          targetUserId: author.id,
          caseId: caso.id,
          reason: null,
          metadata: { label: 'Evento' },
        }),
      ]);
    });

    it('reject: needs a reason, leaves the evento REJECTED, and it can be neither resubmitted nor appealed', async () => {
      const { author, eventId, caso } = await heldForReview('FI');

      const unexplained = await decide(modFI, caso.id, { decision: 'REJECT' });
      expect(unexplained.status).toBe(400);
      expect((await eventRow(eventId)).status).toBe('PENDING_REVIEW');
      expect((await caseRow(caso.id)).status).toBe('OPEN');

      const response = await decide(modFI, caso.id, {
        decision: 'REJECT',
        reason: REJECT_REASON,
      });

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        caseId: caso.id,
        decision: 'REJECT',
        status: 'REJECTED',
      });
      expect(await eventRow(eventId)).toMatchObject({
        status: 'REJECTED',
        hiddenAt: null,
      });
      const closed = await caseRow(caso.id);
      expect(closed).toMatchObject({
        status: 'CLOSED',
        decision: 'REJECT',
        decisionReason: REJECT_REASON,
      });
      expect(closed.closedAt).toBeInstanceOf(Date);
      expect(await rowsOf(eventId, 'PRIOR_REVIEW_REJECTED')).toEqual([
        expect.objectContaining({
          ...aboutEvent(eventId),
          actorId: modFI.id,
          targetUserId: author.id,
          caseId: caso.id,
          reason: REJECT_REASON,
        }),
      ]);
      expect(await entryOf(author, eventId)).toMatchObject({
        status: 'REJECTED',
        reason: REJECT_REASON,
        canResubmit: false,
      });
      expect(
        (await post(author, `/me/submissions/EVENT/${eventId}/resubmit`, {}))
          .status,
      ).toBe(400);
      expect(
        (
          await post(author, '/me/appeals', {
            kind: 'RETIRO',
            caseId: caso.id,
            explanation: 'El enlace es de la inscripción oficial.',
          })
        ).status,
      ).toBe(409);
    });

    it('«Ver autor» refuses an evento caso, which is never anonymous', async () => {
      const { event, caso } = await reported('FI');

      const response = await post(
        modFI,
        `/moderation/cases/${caso.id}/reveal-author`,
        { reason: 'Necesito el contexto.' },
      );

      expect(response.status).toBe(409);
      expect(await rowsOf(event.id, 'AUTHOR_REVEALED')).toEqual([]);
    });
  });

  describe('appeal of an evento retiro', () => {
    it('the author appeals from Mis envíos, another FI moderator accepts it, and the evento is back', async () => {
      const { author, event, caso } = await reported('FI');
      await retire(caso.id);
      const retiro = (await entryOf(author, event.id)).retiro as {
        caseId: string;
      };
      const explanation = 'Es la charla anual de la facultad, abierta a todos.';

      const filed = await post(author, '/me/appeals', {
        kind: 'RETIRO',
        caseId: retiro.caseId,
        explanation,
      });

      expect(filed.status).toBe(201);
      const appealId = filed.body.id as string;
      expect(await rowsOf(event.id, 'APPEAL_FILED')).toEqual([
        expect.objectContaining({
          ...aboutEvent(event.id),
          actorId: author.id,
          targetUserId: author.id,
          caseId: caso.id,
          reason: explanation,
        }),
      ]);
      expect(
        (
          await post(author, '/me/appeals', {
            kind: 'RETIRO',
            caseId: caso.id,
            explanation: 'Otra vez.',
          })
        ).status,
      ).toBe(409);

      // Scope follows the caso's facultad; the decider never sees it.
      const listed = async (user: E2eUser) => {
        const response = await get(user, '/moderation/appeals');
        expect(response.status).toBe(200);
        return (response.body as ListedAppeal[]).find(
          (row) => row.id === appealId,
        );
      };
      expect(await listed(modFCE)).toBeUndefined();
      expect(
        (await get(modFCE, `/moderation/appeals/${appealId}`)).status,
      ).toBe(404);
      expect(
        (
          await post(modFCE, `/moderation/appeals/${appealId}/answer`, {
            accept: true,
            answer: 'Se restaura.',
          })
        ).status,
      ).toBe(404);
      expect(await listed(modFI)).toBeUndefined();
      expect(
        (
          await post(modFI, `/moderation/appeals/${appealId}/answer`, {
            accept: false,
            answer: 'Se mantiene.',
          })
        ).status,
      ).toBe(403);
      expect(await listed(secondFI)).toMatchObject({
        canAnswer: true,
        decision: { kind: 'RETIRO', label: event.title },
      });

      const answer = 'Es un evento de la facultad: se restaura.';
      const answered = await post(
        secondFI,
        `/moderation/appeals/${appealId}/answer`,
        { accept: true, answer },
      );

      expect(answered.status).toBe(201);
      expect(await eventRow(event.id)).toMatchObject({
        status: 'PUBLISHED',
        hiddenAt: null,
      });
      const reverted = await caseRow(caso.id);
      expect(reverted).toMatchObject({
        status: 'CLOSED',
        decision: 'REMOVE',
        decisionReason: RETIRO_REASON,
      });
      expect(reverted.revertedAt).toBeInstanceOf(Date);
      expect(
        await prisma.appeal.findUniqueOrThrow({ where: { id: appealId } }),
      ).toMatchObject({ status: 'ACCEPTED', reviewerId: secondFI.id, answer });
      expect(await rowsOf(event.id, 'APPEAL_ACCEPTED')).toEqual([
        expect.objectContaining({
          ...aboutEvent(event.id),
          actorId: secondFI.id,
          targetUserId: author.id,
          caseId: caso.id,
          reason: answer,
        }),
      ]);
      expect(await rowsOf(event.id, 'RESTORED')).toEqual([
        expect.objectContaining({
          ...aboutEvent(event.id),
          actorId: secondFI.id,
          caseId: caso.id,
          reason: answer,
          metadata: { label: 'Evento', appealId },
        }),
      ]);
      expect(await entryOf(author, event.id)).toMatchObject({
        status: 'PUBLISHED',
      });
    });

    it('refuses an appeal after the shared 14 days', async () => {
      const author = await createUser(prisma);
      const event = await seedEvent(author, 'FI', { status: 'REMOVED' });
      const caso = await prisma.moderationCase.create({
        data: {
          kind: 'REPORTS',
          targetType: 'EVENT',
          eventId: event.id,
          targetAuthorId: author.id,
          status: 'CLOSED',
          openedAt: daysAgo(16),
          closedAt: daysAgo(15),
          decision: 'REMOVE',
          decidedById: modFI.id,
          decisionReason: RETIRO_REASON,
        },
      });

      const response = await post(author, '/me/appeals', {
        kind: 'RETIRO',
        caseId: caso.id,
        explanation: 'No lo vi a tiempo.',
      });

      expect(response.status).toBe(409);
      expect(response.body).toMatchObject({ code: 'WINDOW_CLOSED' });
      expect(await prisma.appeal.count({ where: { caseId: caso.id } })).toBe(0);
    });

    it('keeps an appeal of a material retiro as before', async () => {
      const author = await createUser(prisma);
      const material = await seedMaterial(author, 'FI', 'REMOVED');
      const caso = await prisma.moderationCase.create({
        data: {
          kind: 'REPORTS',
          targetType: 'MATERIAL',
          materialId: material.id,
          targetAuthorId: author.id,
          status: 'CLOSED',
          closedAt: daysAgo(1),
          decision: 'REMOVE',
          decidedById: modFI.id,
          decisionReason: RETIRO_REASON,
        },
      });

      const filed = await post(author, '/me/appeals', {
        kind: 'RETIRO',
        caseId: caso.id,
        explanation: 'Es de otra unidad.',
      });

      expect(filed.status).toBe(201);
      const row = await prisma.moderationEvent.findFirstOrThrow({
        where: { caseId: caso.id, action: 'APPEAL_FILED' },
      });
      expect(row).toMatchObject({
        targetType: 'MATERIAL',
        materialId: material.id,
        eventId: null,
      });
      const listed = async (user: E2eUser) =>
        ((await get(user, '/moderation/appeals')).body as ListedAppeal[]).find(
          (appeal) => appeal.id === filed.body.id,
        );
      expect(await listed(secondFI)).toMatchObject({
        canAnswer: true,
        decision: { kind: 'RETIRO', label: material.title },
      });
      expect(await listed(modFCE)).toBeUndefined();
    });
  });

  describe('history of an evento', () => {
    it('lists each decision filtered by the evento, within its facultad', async () => {
      const { event, caso } = await reported('FI');
      await retire(caso.id);
      await decide(secondFI, caso.id, {
        decision: 'RESTORE',
        reason: RESTORE_REASON,
      }).expect(201);
      const recorded = await prisma.moderationEvent.findMany({
        where: { eventId: event.id },
        select: { id: true },
      });
      expect(recorded).toHaveLength(2);
      const ids = recorded.map((row) => row.id).sort();
      const query = { contentId: event.id };

      for (const viewer of [modFI, secondFI, admin]) {
        const items = await historyItems(viewer, query);
        expect(items.map((item) => item.id).sort()).toEqual(ids);
        expect(items).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              action: 'REMOVED',
              target: { type: 'EVENT', id: event.id, label: 'Evento' },
              caseId: caso.id,
            }),
            expect.objectContaining({
              action: 'RESTORED',
              target: { type: 'EVENT', id: event.id, label: 'Evento' },
              caseId: caso.id,
            }),
          ]),
        );
      }
      expect(await historyItems(modFCE, query)).toEqual([]);
      expect(
        await historyItems(admin, { ...query, facultyId: faculties.FCE }),
      ).toEqual([]);
    });

    it('keeps filtering a material’s history by its facultad', async () => {
      const author = await createUser(prisma);
      const material = await seedMaterial(author, 'FI', 'REMOVED');
      const row = await prisma.moderationEvent.create({
        data: {
          actorId: admin.id,
          action: 'REMOVED',
          targetType: 'MATERIAL',
          materialId: material.id,
          targetUserId: author.id,
          reason: RETIRO_REASON,
        },
      });
      const query = { contentId: material.id };

      expect((await historyItems(modFI, query)).map((item) => item.id)).toEqual(
        [row.id],
      );
      expect(await historyItems(modFCE, query)).toEqual([]);
    });
  });

  it('counts an evento retiro in the author’s escalera, which an FI moderator sees', async () => {
    const { author, event, caso } = await reported('FI');
    await retire(caso.id);

    const file = await get(secondFI, `/moderation/users/${author.id}`);

    expect(file.status).toBe(200);
    expect(file.body.counts).toMatchObject({ retiros90d: 1 });
    expect(file.body.timeline).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'CASE',
          decision: 'REMOVE',
          caseId: caso.id,
          label: event.title,
        }),
      ]),
    );
    expect((await get(modFCE, `/moderation/users/${author.id}`)).status).toBe(
      404,
    );
  });
});
