import type { NestExpressApplication } from '@nestjs/platform-express';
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

describe('private Mochila saved materials (PostgreSQL)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let owner: E2eUser;
  let other: E2eUser;
  let subjectId: string;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
    owner = await createUser(prisma);
    other = await createUser(prisma);
    ({ id: subjectId } = await createSubject(prisma));
    for (const [index, status] of [
      'PUBLISHED',
      'PUBLISHED',
      'PENDING_REVIEW',
      'REMOVED',
      'HIDDEN',
      'REJECTED',
      'PUBLISHED',
    ].entries()) {
      const material = await prisma.material.create({
        data: {
          authorId: other.id,
          subjectId,
          title: `Saved ${index}`,
          fileType: 'pdf',
          fileSize: 10,
          fileUrl: '/test-only.pdf',
          resourceType: 'APUNTE',
          publicationStatus: status as 'PUBLISHED',
          hiddenAt: status === 'HIDDEN' ? new Date() : null,
          isDeleted: index === 6,
        },
      });
      await prisma.savedMaterial.create({
        data: {
          userId: owner.id,
          materialId: material.id,
          createdAt: new Date(`2026-12-0${index + 1}T12:00:00Z`),
        },
      });
    }
  });

  afterAll(async () => {
    await prisma.material.deleteMany({ where: { subjectId } });
    await prisma.subject.delete({ where: { id: subjectId } });
    await prisma.user.deleteMany({
      where: { id: { in: [owner.id, other.id] } },
    });
    await app.close();
  });

  it('requires authentication before looking up any saves', async () => {
    await http().get('/api/v1/materials/saved').expect(401);
  });

  it('paginates only the session owner’s currently visible saves with exact totals and safe DTOs', async () => {
    const first = await http()
      .get('/api/v1/materials/saved?page=1&limit=1')
      .set('Authorization', bearer(app, owner))
      .expect(200);
    expect(first.body.meta).toEqual({
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2,
    });
    expect(
      (first.body as { data: { title: string }[] }).data.map(
        (item) => item.title,
      ),
    ).toEqual(['Saved 1']);
    expect(first.body.data[0]).not.toHaveProperty('userId');
    expect(first.body.data[0]).not.toHaveProperty('savedBy');
    expect(first.body.data[0]).toHaveProperty(
      'savedAt',
      '2026-12-02T12:00:00.000Z',
    );
    const second = await http()
      .get('/api/v1/materials/saved?page=2&limit=1')
      .set('Authorization', bearer(app, owner))
      .expect(200);
    expect(
      (second.body as { data: { title: string }[] }).data.map(
        (item) => item.title,
      ),
    ).toEqual(['Saved 0']);
    const empty = await http()
      .get('/api/v1/materials/saved')
      .set('Authorization', bearer(app, other))
      .expect(200);
    expect(empty.body.data).toEqual([]);
    expect(empty.body.meta.total).toBe(0);
    await http()
      .get(`/api/v1/materials/saved?userId=${owner.id}`)
      .set('Authorization', bearer(app, other))
      .expect(400);
  });

  it.each(['limit=31', 'limit=0', 'page=0', 'page=x'])(
    'rejects invalid pagination %s',
    async (query) => {
      await http()
        .get(`/api/v1/materials/saved?${query}`)
        .set('Authorization', bearer(app, owner))
        .expect(400);
    },
  );
});
