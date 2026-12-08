import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PrismaService } from '../src/prisma/prisma.service';
import {
  bearer,
  createE2eApp,
  createSubject,
  createUser,
  type E2eUser,
} from './support/e2e-app';

const materialIds = (body: unknown) =>
  (body as { material: { id: string } }[]).map((row) => row.material.id);

describe('private bounded study history (PostgreSQL)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let owner: E2eUser;
  let other: E2eUser;
  let subjectId: string;
  let materialId: string;
  const http = () => request(app.getHttpServer());
  const history = (user: E2eUser) =>
    http()
      .get('/api/v1/me/study-history')
      .set('Authorization', bearer(app, user));
  const open = (id: string, user = owner) =>
    http()
      .post(`/api/v1/materials/${id}/study-view`)
      .set('Authorization', bearer(app, user));

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
    // Keep one ephemeral listener alive for the entire concurrent HTTP batch.
    // Supertest otherwise closes its temporary listener after the first reply.
    await app.listen(0, '127.0.0.1');
    owner = await createUser(prisma);
    other = await createUser(prisma);
    ({ id: subjectId } = await createSubject(prisma));
    ({ id: materialId } = await prisma.material.create({
      data: {
        title: 'Recently opened resource',
        authorId: other.id,
        subjectId,
        resourceType: 'APUNTE',
        fileType: 'pdf',
        fileSize: 10,
        fileUrl: '/study-history-fixture.pdf',
      },
    }));
  });
  afterAll(async () => {
    await prisma.material.deleteMany({ where: { subjectId } });
    await prisma.subject.delete({ where: { id: subjectId } });
    await prisma.user.deleteMany({
      where: { id: { in: [owner.id, other.id] } },
    });
    await app.close();
  });

  it('requires a session to record or read study history', async () => {
    await http().post(`/api/v1/materials/${materialId}/study-view`).expect(401);
    await http().get('/api/v1/me/study-history').expect(401);
  });

  it('keeps distinct open records owner-only, no-store and absent from public material data', async () => {
    const beforePublic = await http()
      .get(`/api/v1/materials/${materialId}`)
      .expect(200);
    await open(materialId).expect(200);
    await open(materialId).expect(200);
    const response = await history(owner).expect(200);
    expect(response.headers['cache-control']).toBe('private, no-store');
    expect(response.body).toHaveLength(1);
    expect(response.body[0]).toMatchObject({
      material: { id: materialId, title: 'Recently opened resource' },
    });
    expect(Number.isNaN(Date.parse(response.body[0].openedAt))).toBe(false);
    expect(response.body[0]).not.toHaveProperty('userId');
    expect((await history(other).expect(200)).body).toEqual([]);
    await http()
      .get(`/api/v1/me/study-history?userId=${owner.id}`)
      .set('Authorization', bearer(app, other))
      .expect(400);
    const publicRead = await http()
      .get(`/api/v1/materials/${materialId}`)
      .expect(200);
    expect(publicRead.body).toEqual(beforePublic.body);
    expect(publicRead.body).not.toHaveProperty('studyHistory');
    expect(publicRead.body).not.toHaveProperty('openedAt');
    expect((await history(other).expect(200)).body).toEqual([]);
  });

  it('physically keeps twenty distinct records across concurrent opens and returns the newest three', async () => {
    const ids = Array.from({ length: 23 }, () => randomUUID());
    await prisma.material.createMany({
      data: ids.map((id, index) => ({
        id,
        title: `Recent resource ${index}`,
        authorId: other.id,
        subjectId,
        resourceType: 'APUNTE',
        fileType: 'pdf',
        fileSize: 10,
        fileUrl: '/history-many.pdf',
      })),
    });
    await Promise.all(ids.map((id) => open(id).expect(200)));
    const stored = await prisma.materialStudyHistory.findMany({
      where: { userId: owner.id },
      orderBy: [{ openedAt: 'desc' }, { materialId: 'asc' }],
    });
    expect(stored).toHaveLength(20);
    expect(new Set(stored.map((row) => row.materialId)).size).toBe(20);
    const response = await history(owner).expect(200);
    expect(materialIds(response.body)).toEqual(
      stored.slice(0, 3).map((row) => row.materialId),
    );
    const oldestRetained = stored.at(-1)!.materialId;
    await open(oldestRetained).expect(200);
    expect((await history(owner).expect(200)).body[0].material.id).toBe(
      oldestRetained,
    );
    expect(
      await prisma.materialStudyHistory.count({ where: { userId: owner.id } }),
    ).toBe(20);
    expect((await history(other).expect(200)).body).toEqual([]);
  });

  it('rejects unavailable materials and never records a public read as another account’s activity', async () => {
    const baseline = await prisma.materialStudyHistory.count({
      where: { userId: owner.id },
    });
    for (const status of [
      'PENDING_REVIEW',
      'HIDDEN',
      'REMOVED',
      'REJECTED',
    ] as const) {
      const material = await prisma.material.create({
        data: {
          title: `Unavailable ${status}`,
          authorId: other.id,
          subjectId,
          resourceType: 'APUNTE',
          fileType: 'pdf',
          fileSize: 10,
          fileUrl: '/history-private.pdf',
          publicationStatus: status,
          hiddenAt: status === 'HIDDEN' ? new Date() : null,
        },
      });
      await open(material.id).expect(404);
    }
    await open(randomUUID()).expect(404);
    await open('not-a-uuid').expect(400);
    expect(
      await prisma.materialStudyHistory.count({ where: { userId: owner.id } }),
    ).toBe(baseline);
    await http()
      .get(`/api/v1/materials/${materialId}`)
      .set('Authorization', bearer(app, other))
      .expect(200);
    expect((await history(other).expect(200)).body).toEqual([]);
  });

  it('cleans both owners on author deletion or moderation removal, without resurrecting restored activity', async () => {
    for (const change of ['author-delete', 'moderation-remove']) {
      await open(materialId).expect(200);
      await open(materialId, other).expect(200);
      expect(
        await prisma.materialStudyHistory.count({ where: { materialId } }),
      ).toBe(2);
      if (change === 'author-delete') {
        await http()
          .delete(`/api/v1/materials/${materialId}`)
          .set('Authorization', bearer(app, other))
          .expect(200);
      } else {
        await prisma.material.update({
          where: { id: materialId },
          data: { publicationStatus: 'REMOVED' },
        });
      }
      expect(
        await prisma.materialStudyHistory.count({ where: { materialId } }),
      ).toBe(0);
      await prisma.material.update({
        where: { id: materialId },
        data: { isDeleted: false, publicationStatus: 'PUBLISHED' },
      });
      for (const user of [owner, other]) {
        expect(
          materialIds((await history(user).expect(200)).body),
        ).not.toContain(materialId);
      }
    }
  });

  it('does not retain a removed material after a concurrent open and author deletion', async () => {
    const [view, removal] = await Promise.all([
      open(materialId),
      http()
        .delete(`/api/v1/materials/${materialId}`)
        .set('Authorization', bearer(app, other)),
    ]);
    expect([200, 404]).toContain(view.status);
    expect(removal.status).toBe(200);
    expect(
      await prisma.materialStudyHistory.count({ where: { materialId } }),
    ).toBe(0);
    await prisma.material.update({
      where: { id: materialId },
      data: { isDeleted: false },
    });
    expect(materialIds((await history(owner).expect(200)).body)).not.toContain(
      materialId,
    );
  });
});
