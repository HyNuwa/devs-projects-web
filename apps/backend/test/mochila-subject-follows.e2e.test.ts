import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { PrismaService } from '../src/prisma/prisma.service';
import type { PublicationStatus } from '../src/generated/prisma';
import {
  bearer,
  createE2eApp,
  createSubject,
  createUser,
  type E2eUser,
} from './support/e2e-app';

describe('private followed materias in Mochila (PostgreSQL)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let owner: E2eUser;
  let other: E2eUser;
  let subjectId: string;
  let code: string;
  const http = () => request(app.getHttpServer());
  const list = (user: E2eUser) =>
    http()
      .get('/api/v1/me/followed-subjects')
      .set('Authorization', bearer(app, user));

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
    owner = await createUser(prisma);
    other = await createUser(prisma);
    ({ id: subjectId } = await createSubject(prisma));
    code = `FOLLOW-${subjectId.slice(0, 8)}`;
    await prisma.subject.update({ where: { id: subjectId }, data: { code } });
  });

  afterAll(async () => {
    await prisma.material.deleteMany({ where: { subjectId } });
    await prisma.subject.delete({ where: { id: subjectId } });
    await prisma.user.deleteMany({
      where: { id: { in: [owner.id, other.id] } },
    });
    await app.close();
  });

  it('requires a session for following and listing', async () => {
    await http().put(`/api/v1/subjects/${subjectId}/follow`).expect(401);
    await http().get('/api/v1/me/followed-subjects').expect(401);
  });

  it('keeps idempotent follows private to the session owner without changing the public subject', async () => {
    await http()
      .put(`/api/v1/subjects/${subjectId}/follow`)
      .set('Authorization', bearer(app, owner))
      .expect(200);
    const first = await list(owner).expect(200);
    expect(first.body.data).toHaveLength(1);
    expect(first.body.data[0]).toMatchObject({
      subject: { id: subjectId, code },
    });
    await http()
      .put(`/api/v1/subjects/${subjectId}/follow`)
      .set('Authorization', bearer(app, owner))
      .expect(200);
    const repeated = await list(owner).expect(200);
    expect(repeated.body.data).toEqual(first.body.data);
    expect((await list(other).expect(200)).body.data).toEqual([]);
    await http()
      .get(`/api/v1/me/followed-subjects?userId=${owner.id}`)
      .set('Authorization', bearer(app, other))
      .expect(400);
    const publicSubject = await http()
      .get(`/api/v1/subjects/${code}`)
      .expect(200);
    expect(publicSubject.body).not.toHaveProperty('followers');
    expect(publicSubject.body).not.toHaveProperty('lastViewedAt');
    await http()
      .delete(`/api/v1/subjects/${subjectId}/follow`)
      .set('Authorization', bearer(app, other))
      .expect(200);
    expect((await list(owner).expect(200)).body.data).toHaveLength(1);
  });

  it('derives resource and novelty counts only from current public content and the authorized creation-time fallback', async () => {
    await http()
      .put(`/api/v1/subjects/${subjectId}/follow`)
      .set('Authorization', bearer(app, owner))
      .expect(200);
    const baseline = new Date(Date.now() - 2 * 86_400_000);
    const old = new Date(baseline.getTime() - 86_400_000);
    const fresh = new Date(baseline.getTime() + 86_400_000);
    await prisma.subjectFollow.update({
      where: { userId_subjectId: { userId: owner.id, subjectId } },
      data: { lastViewedAt: baseline },
    });
    const material = (
      title: string,
      status: PublicationStatus,
      createdAt: Date,
      isDeleted = false,
    ) =>
      prisma.material.create({
        data: {
          title,
          authorId: other.id,
          subjectId,
          resourceType: 'APUNTE',
          fileType: 'pdf',
          fileSize: 10,
          fileUrl: '/follow-test.pdf',
          publicationStatus: status,
          createdAt,
          isDeleted,
          hiddenAt: status === 'HIDDEN' ? new Date() : null,
          statusChangedAt: new Date(),
        },
      });
    await Promise.all([
      material('New public material', 'PUBLISHED', fresh),
      material('Existing public material', 'PUBLISHED', old),
      material('Old restored material', 'PUBLISHED', old),
      material('Older pending material now public', 'PUBLISHED', old),
      material('Pending material', 'PENDING_REVIEW', fresh),
      material('Hidden material', 'HIDDEN', fresh),
      material('Removed material', 'REMOVED', fresh),
      material('Rejected material', 'REJECTED', fresh),
      material('Deleted material', 'PUBLISHED', fresh, true),
      prisma.courseReview.create({
        data: {
          userId: other.id,
          subjectId,
          recommendation: 4,
          isAnonymous: true,
          createdAt: fresh,
        },
      }),
      prisma.courseReview.create({
        data: {
          userId: other.id,
          subjectId,
          recommendation: 4,
          publicationStatus: 'PENDING_REVIEW',
          createdAt: fresh,
        },
      }),
      prisma.examExperience.create({
        data: {
          userId: other.id,
          subjectId,
          year: 2026,
          format: 'ESCRITO',
          createdAt: fresh,
        },
      }),
      prisma.examExperience.create({
        data: {
          userId: other.id,
          subjectId,
          year: 2026,
          format: 'ESCRITO',
          publicationStatus: 'REMOVED',
          createdAt: fresh,
        },
      }),
    ]);
    const response = await list(owner).expect(200);
    expect(response.headers['cache-control']).toBe('private, no-store');
    expect(response.body.data[0]).toMatchObject({
      resourceCount: 4,
      noveltyCount: 3,
    });
    expect(response.body.data[0]).not.toHaveProperty('userId');
  });

  it('records an authenticated visit without implicitly following or moving the private clock backwards', async () => {
    const visit = (user: E2eUser) =>
      http()
        .post(`/api/v1/subjects/${subjectId}/study-view`)
        .set('Authorization', bearer(app, user));
    await http().post(`/api/v1/subjects/${subjectId}/study-view`).expect(401);
    expect((await visit(other).expect(200)).body).toEqual({ following: false });
    expect((await list(other).expect(200)).body.data).toEqual([]);

    const baseline = new Date(Date.now() - 60_000);
    await prisma.subjectFollow.update({
      where: { userId_subjectId: { userId: owner.id, subjectId } },
      data: { lastViewedAt: baseline },
    });
    await prisma.material.create({
      data: {
        title: 'New since visit',
        authorId: other.id,
        subjectId,
        resourceType: 'APUNTE',
        fileType: 'pdf',
        fileSize: 10,
        fileUrl: '/follow-new.pdf',
      },
    });
    expect((await list(owner).expect(200)).body.data[0].noveltyCount).toBe(1);
    expect((await visit(owner).expect(200)).body).toEqual({ following: true });
    expect((await list(owner).expect(200)).body.data[0].noveltyCount).toBe(0);

    const future = new Date(Date.now() + 3_600_000);
    await prisma.subjectFollow.update({
      where: { userId_subjectId: { userId: owner.id, subjectId } },
      data: { lastViewedAt: future },
    });
    await visit(owner).expect(200);
    expect((await list(owner).expect(200)).body.data[0].lastViewedAt).toBe(
      future.toISOString(),
    );
    await http()
      .delete(`/api/v1/subjects/${subjectId}/follow`)
      .set('Authorization', bearer(app, owner))
      .expect(200);
    expect((await list(owner).expect(200)).body.data).toEqual([]);
  });

  it('validates bounded pagination and returns disjoint pages with exact owner-only totals', async () => {
    const { facultyId } = await prisma.subject.findUniqueOrThrow({
      where: { id: subjectId },
      select: { facultyId: true },
    });
    const ids = [randomUUID(), randomUUID(), randomUUID()];
    try {
      await prisma.subject.createMany({
        data: ids.map((id) => ({
          id,
          facultyId,
          code: `PAGE-${id}`,
          name: 'Pagination fixture',
        })),
      });
      await prisma.subjectFollow.createMany({
        data: [subjectId, ...ids].map((id) => ({
          userId: owner.id,
          subjectId: id,
        })),
      });
      for (const query of ['page=0', 'limit=31', 'limit=0', 'page=nope']) {
        await http()
          .get(`/api/v1/me/followed-subjects?${query}`)
          .set('Authorization', bearer(app, owner))
          .expect(400);
      }
      const first = await http()
        .get('/api/v1/me/followed-subjects?page=1&limit=2')
        .set('Authorization', bearer(app, owner))
        .expect(200);
      const second = await http()
        .get('/api/v1/me/followed-subjects?page=2&limit=2')
        .set('Authorization', bearer(app, owner))
        .expect(200);
      expect(first.body.meta).toEqual({
        page: 1,
        limit: 2,
        total: 4,
        totalPages: 2,
      });
      expect(second.body.data).toHaveLength(2);
      expect(
        new Set(
          [...first.body.data, ...second.body.data].map(
            (row: { subject: { id: string } }) => row.subject.id,
          ),
        ).size,
      ).toBe(4);
      expect((await list(other).expect(200)).body.meta.total).toBe(0);
    } finally {
      await prisma.subject.deleteMany({ where: { id: { in: ids } } });
      await prisma.subjectFollow.deleteMany({ where: { userId: owner.id } });
    }
  });
});
