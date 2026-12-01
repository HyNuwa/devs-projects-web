import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { randomUUID } from 'node:crypto';

import { normalizeEventTitle } from '../src/modules/events/event-rules';
import { FI_UNJU_FACULTY_ID } from '../src/modules/institutions/institutions.constants';
import type { PrismaService } from '../src/prisma/prisma.service';
import {
  bearer,
  createE2eApp,
  createSubject,
  createUser,
  type E2eUser,
  createStudent,
} from './support/e2e-app';

type AppealItem = {
  id: string;
  kind: string;
  appellant: { hidden: boolean; username: string | null };
  decidedBy: { username: string | null };
};

/** An appeal as the viewer sees it, without its id and timestamps. */
function withoutTimes(item: {
  id: string;
  createdAt: string;
  decision: { decidedAt: string };
}) {
  const { id: _id, createdAt: _createdAt, decision, ...rest } = item;
  const { decidedAt: _decidedAt, ...decisionRest } = decision;
  return { ...rest, decision: decisionRest };
}

describe('reviewing appeals (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let decider: E2eUser;
  let reviewer: E2eUser;
  let admin: E2eUser;
  let subjectId: string;

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
    decider = await createUser(prisma, 'MODERATOR');
    reviewer = await createUser(prisma, 'MODERATOR');
    admin = await createUser(prisma, 'ADMIN');
    ({ id: subjectId } = await createSubject(prisma));
  });

  afterAll(async () => {
    await app.close();
  });

  const as = (user: E2eUser) => ({
    get: (path: string) =>
      request(app.getHttpServer())
        .get(`/api/v1${path}`)
        .set('Authorization', bearer(app, user)),
    post: (path: string, body: object) =>
      request(app.getHttpServer())
        .post(`/api/v1${path}`)
        .set('Authorization', bearer(app, user))
        .send(body),
  });

  /** A reseña by `author`, anonymous unless `signed`, retired by `decider` and appealed. */
  async function appealedRetiro(author: E2eUser, { signed = false } = {}) {
    const review = await prisma.courseReview.create({
      data: {
        userId: author.id,
        subjectId,
        recommendation: 2,
        isAnonymous: !signed,
        comment: 'Reseña e2e',
        publicationStatus: 'REMOVED',
        authorFacingReason: 'Insultos',
      },
    });
    const moderationCase = await prisma.moderationCase.create({
      data: {
        kind: 'REPORTS',
        targetType: 'COURSE_REVIEW',
        courseReviewId: review.id,
        targetAuthorId: author.id,
        status: 'CLOSED',
        closedAt: new Date(),
        decision: 'REMOVE',
        decidedById: decider.id,
        decisionReason: 'Insultos',
      },
    });
    await as(author)
      .post('/me/appeals', {
        kind: 'RETIRO',
        caseId: moderationCase.id,
        explanation: 'No insulté a nadie.',
      })
      .expect(201);
    const appeal = await prisma.appeal.findUniqueOrThrow({
      where: { caseId: moderationCase.id },
    });
    return { review, appeal };
  }

  it('hides anonymous appellants and never lists the viewer’s own decisions', async () => {
    const author = await createStudent(prisma);
    const { appeal } = await appealedRetiro(author);

    const forReviewer = await as(reviewer)
      .get('/moderation/appeals')
      .expect(200);
    const item = (forReviewer.body as AppealItem[]).find(
      (entry) => entry.id === appeal.id,
    );
    expect(item).toBeDefined();
    expect(item!.appellant).toEqual({ hidden: true, username: null });
    expect(JSON.stringify(forReviewer.body)).not.toContain(author.id);

    const forDecider = await as(decider).get('/moderation/appeals').expect(200);
    expect(
      (forDecider.body as AppealItem[]).some((entry) => entry.id === appeal.id),
    ).toBe(false);
  });

  it('shows the appealed decision, the explanation and the content in the detail', async () => {
    const author = await createStudent(prisma);
    const { appeal } = await appealedRetiro(author);

    const { body } = await as(admin)
      .get(`/moderation/appeals/${appeal.id}`)
      .expect(200);

    expect(body).toEqual(
      expect.objectContaining({
        id: appeal.id,
        explanation: 'No insulté a nadie.',
        canAnswer: true,
        appellant: { hidden: true, username: null },
        decision: expect.objectContaining({
          kind: 'RETIRO',
          reason: 'Insultos',
        }),
      }),
    );
    expect(JSON.stringify(body)).not.toContain(author.id);
  });

  it('names an appealed evento retiro by the evento’s title in the list and the detail', async () => {
    const author = await createStudent(prisma);
    const title = `Taller de Git ${randomUUID().slice(0, 8)}`;
    const event = await prisma.event.create({
      data: {
        authorId: author.id,
        facultyId: FI_UNJU_FACULTY_ID,
        title,
        normalizedTitle: normalizeEventTitle(title),
        description: 'Un taller práctico de ramas, merges y pull requests.',
        category: 'WORKSHOP',
        audience: 'UNIVERSITY',
        modality: 'IN_PERSON',
        place: 'Aula 15',
        status: 'REMOVED',
        dates: {
          create: [{ startsAt: new Date(Date.now() + 7 * 86_400_000) }],
        },
      },
    });
    const moderationCase = await prisma.moderationCase.create({
      data: {
        kind: 'REPORTS',
        targetType: 'EVENT',
        eventId: event.id,
        targetAuthorId: author.id,
        status: 'CLOSED',
        closedAt: new Date(),
        decision: 'REMOVE',
        decidedById: decider.id,
        decisionReason: 'Spam',
      },
    });
    await as(author)
      .post('/me/appeals', {
        kind: 'RETIRO',
        caseId: moderationCase.id,
        explanation: 'Es un taller real de la facultad.',
      })
      .expect(201);
    const appeal = await prisma.appeal.findUniqueOrThrow({
      where: { caseId: moderationCase.id },
    });

    const list = await as(admin).get('/moderation/appeals').expect(200);
    expect(
      (list.body as (AppealItem & { decision: unknown })[]).find(
        (entry) => entry.id === appeal.id,
      )?.decision,
    ).toMatchObject({ kind: 'RETIRO', label: title, reason: 'Spam' });

    const { body } = await as(admin)
      .get(`/moderation/appeals/${appeal.id}`)
      .expect(200);
    expect(body).toMatchObject({
      decision: { kind: 'RETIRO', label: title },
      content: { caseId: moderationCase.id, type: 'EVENT', label: title },
    });
  });

  it('sends every appeal about anonymous content to admins, whoever appeals', async () => {
    const student = await createStudent(prisma);
    const staff = await createUser(prisma, 'MODERATOR');
    const fromStudent = (await appealedRetiro(student)).appeal;
    const fromStaff = (await appealedRetiro(staff)).appeal;

    type ListItem = AppealItem & {
      canAnswer: boolean;
      createdAt: string;
      decision: { decidedAt: string };
    };
    const list = await as(reviewer).get('/moderation/appeals').expect(200);
    const items = list.body as ListItem[];
    const shape = (id: string) => {
      const item = items.find((entry) => entry.id === id);
      expect(item).toBeDefined();
      return withoutTimes(item!);
    };
    expect(shape(fromStudent.id)).toEqual(
      expect.objectContaining({
        canAnswer: false,
        appellant: { hidden: true, username: null },
      }),
    );
    expect(shape(fromStaff.id)).toEqual(shape(fromStudent.id));
    expect(JSON.stringify(list.body)).not.toContain(student.id);
    expect(JSON.stringify(list.body)).not.toContain(staff.id);

    // The pending count is the same list, read-only items included.
    const summary = await as(reviewer).get('/moderation/summary').expect(200);
    expect(summary.body.pendingAppeals).toBe(items.length);

    const details: Record<string, unknown>[] = [];
    for (const appeal of [fromStudent, fromStaff]) {
      const { body } = await as(reviewer)
        .get(`/moderation/appeals/${appeal.id}`)
        .expect(200);
      expect(body.canAnswer).toBe(false);
      expect(body).not.toHaveProperty('explanation');
      expect(body.content ?? null).toBeNull();
      details.push(withoutTimes(body));

      const refused = await as(reviewer)
        .post(`/moderation/appeals/${appeal.id}/answer`, {
          accept: true,
          answer: 'Se restituye la reseña.',
        })
        .expect(403);
      expect(refused.body.message).toBe('No podés resolver esta apelación');
    }
    expect(details[1]).toEqual(details[0]);

    const forAdmin = await as(admin).get('/moderation/appeals').expect(200);
    for (const appeal of [fromStudent, fromStaff]) {
      expect(
        (forAdmin.body as ListItem[]).find((entry) => entry.id === appeal.id)
          ?.canAnswer,
      ).toBe(true);
      await as(admin)
        .post(`/moderation/appeals/${appeal.id}/answer`, {
          accept: true,
          answer: 'Se restituye la reseña.',
        })
        .expect(201);
    }
  });

  it('sends the appeal of an advertencia from an anonymous caso to admins, hiding the appellant from moderators', async () => {
    const student = await createStudent(prisma);
    const { username } = await prisma.user.findUniqueOrThrow({
      where: { id: student.id },
    });
    const review = await prisma.courseReview.create({
      data: {
        userId: student.id,
        subjectId,
        recommendation: 2,
        isAnonymous: true,
        comment: 'Reseña anónima e2e',
      },
    });
    const moderationCase = await prisma.moderationCase.create({
      data: {
        kind: 'REPORTS',
        targetType: 'COURSE_REVIEW',
        courseReviewId: review.id,
        targetAuthorId: student.id,
      },
    });
    await as(decider)
      .post(`/moderation/cases/${moderationCase.id}/decision`, {
        decision: 'REMOVE',
        reason: 'Insultos',
        warn: true,
      })
      .expect(201);
    const sanction = await prisma.sanction.findFirstOrThrow({
      where: { userId: student.id, caseId: moderationCase.id },
    });
    await as(student)
      .post('/me/appeals', {
        kind: 'SANCTION',
        sanctionId: sanction.id,
        explanation: 'No insulté a nadie.',
      })
      .expect(201);
    const appeal = await prisma.appeal.findFirstOrThrow({
      where: { sanctionId: sanction.id },
    });

    const list = await as(reviewer).get('/moderation/appeals').expect(200);
    const item = (list.body as Array<AppealItem & { canAnswer: boolean }>).find(
      (entry) => entry.id === appeal.id,
    );
    expect(item).toEqual(
      expect.objectContaining({
        kind: 'SANCTION',
        canAnswer: false,
        appellant: { hidden: true, username: null },
      }),
    );
    expect(JSON.stringify(list.body)).not.toContain(username);
    expect(JSON.stringify(list.body)).not.toContain(student.id);

    const detail = await as(reviewer)
      .get(`/moderation/appeals/${appeal.id}`)
      .expect(200);
    expect(detail.body.canAnswer).toBe(false);
    expect(detail.body).not.toHaveProperty('explanation');
    expect(JSON.stringify(detail.body)).not.toContain(username);
    expect(JSON.stringify(detail.body)).not.toContain(student.id);

    const refused = await as(reviewer)
      .post(`/moderation/appeals/${appeal.id}/answer`, {
        accept: true,
        answer: 'Se anula.',
      })
      .expect(403);
    expect(refused.body.message).toBe('No podés resolver esta apelación');
    expect(JSON.stringify(refused.body)).not.toContain(username);

    const forAdmin = await as(admin)
      .get(`/moderation/appeals/${appeal.id}`)
      .expect(200);
    expect(forAdmin.body).toEqual(
      expect.objectContaining({
        canAnswer: true,
        appellant: { hidden: false, username },
      }),
    );
    await as(admin)
      .post(`/moderation/appeals/${appeal.id}/answer`, {
        accept: true,
        answer: 'Se anula la advertencia.',
      })
      .expect(201);
    expect(
      (await prisma.sanction.findUniqueOrThrow({ where: { id: sanction.id } }))
        .voidedAt,
    ).not.toBeNull();
  });

  it('lists a staff appellant’s appeal of signed content read-only for other moderators', async () => {
    const staffAuthor = await createUser(prisma, 'MODERATOR');
    const { appeal } = await appealedRetiro(staffAuthor, { signed: true });

    const list = await as(reviewer).get('/moderation/appeals').expect(200);
    expect(
      (list.body as Array<{ id: string; canAnswer: boolean }>).find(
        (entry) => entry.id === appeal.id,
      )?.canAnswer,
    ).toBe(false);
    await as(reviewer)
      .post(`/moderation/appeals/${appeal.id}/answer`, {
        accept: true,
        answer: 'Se restituye la reseña.',
      })
      .expect(403);
  });

  it('marks the appeals a moderator may answer', async () => {
    const author = await createStudent(prisma);
    const { appeal } = await appealedRetiro(author, { signed: true });
    const list = await as(reviewer).get('/moderation/appeals').expect(200);
    expect(
      (list.body as Array<{ id: string; canAnswer: boolean }>).find(
        (entry) => entry.id === appeal.id,
      )?.canAnswer,
    ).toBe(true);
  });

  it('keeps appeals of suspensiones for admins', async () => {
    const student = await createStudent(prisma);
    await as(admin)
      .post(`/moderation/users/${student.id}/suspend`, {
        reason: 'Spam.',
        duration: '7_DAYS',
      })
      .expect(201);
    const sanction = await prisma.sanction.findFirstOrThrow({
      where: { userId: student.id },
    });
    const appeal = await prisma.appeal.create({
      data: {
        appellantId: student.id,
        kind: 'SANCTION',
        sanctionId: sanction.id,
        explanation: 'No fui yo.',
        decidedById: admin.id,
      },
    });

    const forReviewer = await as(reviewer)
      .get('/moderation/appeals')
      .expect(200);
    expect(
      (forReviewer.body as AppealItem[]).some(
        (entry) => entry.id === appeal.id,
      ),
    ).toBe(false);
    await as(reviewer).get(`/moderation/appeals/${appeal.id}`).expect(403);

    const otherAdmin = await createUser(prisma, 'ADMIN');
    const forAdmin = await as(otherAdmin)
      .get('/moderation/appeals')
      .expect(200);
    expect(
      (forAdmin.body as AppealItem[]).some((entry) => entry.id === appeal.id),
    ).toBe(true);
  });

  it('answers an appeal: accepting restores the retired reseña', async () => {
    const author = await createStudent(prisma);
    const { review, appeal } = await appealedRetiro(author, { signed: true });

    await as(reviewer)
      .post(`/moderation/appeals/${appeal.id}/answer`, {
        accept: true,
        answer: 'Criticaba la cursada, no a una persona.',
      })
      .expect(201);

    const restored = await prisma.courseReview.findUniqueOrThrow({
      where: { id: review.id },
    });
    expect(restored.publicationStatus).toBe('PUBLISHED');
    await as(reviewer)
      .post(`/moderation/appeals/${appeal.id}/answer`, {
        accept: false,
        answer: 'x',
      })
      .expect(409);
  });

  it('refuses a string accept and leaves the appeal undecided', async () => {
    const author = await createStudent(prisma);
    const { review, appeal } = await appealedRetiro(author, { signed: true });

    const { body } = await as(reviewer)
      .post(`/moderation/appeals/${appeal.id}/answer`, {
        accept: 'false',
        answer: 'Hay insultos a la docente.',
      })
      .expect(400);

    expect(JSON.stringify(body)).toContain('accept');
    expect(
      await prisma.appeal.findUniqueOrThrow({ where: { id: appeal.id } }),
    ).toMatchObject({ status: 'PENDING', answer: null, answeredAt: null });
    expect(
      (
        await prisma.courseReview.findUniqueOrThrow({
          where: { id: review.id },
        })
      ).publicationStatus,
    ).toBe('REMOVED');
  });

  it('tells the author the appeal status and answer, never who reviewed it', async () => {
    const author = await createStudent(prisma);
    const { review, appeal } = await appealedRetiro(author);
    await as(admin)
      .post(`/moderation/appeals/${appeal.id}/answer`, {
        accept: false,
        answer: 'Hay insultos a la docente.',
      })
      .expect(201);

    const { body } = await as(author).get('/me/submissions').expect(200);
    const entry = (body as Array<{ id: string; retiro: unknown }>).find(
      (submission) => submission.id === review.id,
    );
    expect(entry?.retiro).toEqual(
      expect.objectContaining({
        appealable: false,
        appeal: expect.objectContaining({
          status: 'REJECTED',
          answer: 'Hay insultos a la docente.',
        }),
      }),
    );
    expect(JSON.stringify(body)).not.toContain(admin.id);
  });

  it('lists the account’s own sanciones without who applied them', async () => {
    const student = await createStudent(prisma);
    await as(reviewer)
      .post(`/moderation/users/${student.id}/mute`, { reason: 'Spam.' })
      .expect(201);

    const { body } = await as(student).get('/me/sanctions').expect(200);

    expect(body).toEqual([
      expect.objectContaining({
        type: 'MUTE',
        reason: 'Spam.',
        appealable: true,
        appealStatus: null,
        appealAnswer: null,
      }),
    ]);
    expect(JSON.stringify(body)).not.toContain(reviewer.id);
  });
});
