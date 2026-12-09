import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { normalizeSearchKey } from '../src/common/search/search-key';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PrismaService } from '../src/prisma/prisma.service';
import {
  bearer,
  createE2eApp,
  createSubject,
  createUser,
  type E2eUser,
} from './support/e2e-app';

describe('private collections (PostgreSQL)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let owner: E2eUser;
  let other: E2eUser;
  let subjectId: string;
  let materialId: string;
  const http = () => request(app.getHttpServer());
  const create = async (name: string, user = owner) => {
    const result = await http()
      .post('/api/v1/me/collections')
      .set('Authorization', bearer(app, user))
      .send({ name })
      .expect(201);
    return result.body.id as string;
  };
  const add = (id: string, user = owner) =>
    http()
      .put(`/api/v1/me/collections/${id}/materials/${materialId}`)
      .set('Authorization', bearer(app, user));
  const detail = (id: string, user = owner) =>
    http()
      .get(`/api/v1/me/collections/${id}`)
      .set('Authorization', bearer(app, user));
  const unsave = (confirmation?: number) =>
    http()
      .put(`/api/v1/materials/${materialId}/saved`)
      .set('Authorization', bearer(app, owner))
      .send({
        isSaved: false,
        ...(confirmation === undefined
          ? {}
          : { confirmedCollectionCount: confirmation }),
      });
  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
    await app.listen(0, '127.0.0.1');
    owner = await createUser(prisma);
    other = await createUser(prisma);
    ({ id: subjectId } = await createSubject(prisma));
    ({ id: materialId } = await prisma.material.create({
      data: {
        title: 'Collection fixture',
        authorId: other.id,
        subjectId,
        resourceType: 'APUNTE',
        fileType: 'pdf',
        fileSize: 10,
        fileUrl: '/collection.pdf',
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
  it('creates and lists a named collection only for the current session', async () => {
    await http().get('/api/v1/me/collections').expect(401);
    const created = await http()
      .post('/api/v1/me/collections')
      .set('Authorization', bearer(app, owner))
      .send({ name: '  Parcial de grafos  ' })
      .expect(201);
    expect(created.body).toMatchObject({
      name: 'Parcial de grafos',
      resourceCount: 0,
    });
    const list = await http()
      .get('/api/v1/me/collections')
      .set('Authorization', bearer(app, owner))
      .expect(200);
    expect(list.headers['cache-control']).toBe('private, no-store');
    expect(list.body.data).toEqual([created.body]);
    expect(list.body.meta.total).toBe(1);
  });
  it('requires current count confirmation before unsaving collected content and leaves the other owner untouched', async () => {
    const first = await create('First');
    const second = await create('Second');
    const foreign = await create('Other private collection', other);
    await add(first).expect(200);
    await add(second).expect(200);
    await add(foreign, other).expect(200);
    const before = await detail(first).expect(200);
    const warning = await unsave().expect(409);
    expect(warning.body).toMatchObject({
      code: 'COLLECTION_CONFIRMATION_REQUIRED',
      collectionCount: 2,
    });
    expect((await detail(first).expect(200)).body).toEqual(before.body);
    expect(
      (
        await http()
          .get(`/api/v1/materials/${materialId}/viewer-state`)
          .set('Authorization', bearer(app, owner))
          .expect(200)
      ).body.isSaved,
    ).toBe(true);
    const third = await create('Added while confirming');
    await add(third).expect(200);
    const stale = await unsave(2).expect(409);
    expect(stale.body.collectionCount).toBe(3);
    expect((await detail(second).expect(200)).body.meta.total).toBe(1);
    await prisma.materialCollection.updateMany({
      where: { id: { in: [first, second, third] } },
      data: { updatedAt: new Date('2000-01-01T00:00:00Z') },
    });
    await unsave(3).expect(200);
    for (const id of [first, second, third])
      expect(
        Date.parse((await detail(id).expect(200)).body.collection.updatedAt),
      ).toBeGreaterThan(Date.parse('2000-01-01T00:00:00Z'));
    for (const id of [first, second, third])
      expect((await detail(id).expect(200)).body.meta.total).toBe(0);
    expect((await detail(foreign, other).expect(200)).body.meta.total).toBe(1);
    expect(
      (
        await http()
          .get(`/api/v1/materials/${materialId}/viewer-state`)
          .set('Authorization', bearer(app, owner))
          .expect(200)
      ).body.isSaved,
    ).toBe(false);
    await unsave().expect(200);
  });

  it('validates names and pagination, rejects owner overrides and hides another owner’s collection on every operation', async () => {
    const id = await create('Private name');
    for (const name of ['', '   ', 'x'.repeat(101), 42]) {
      await http()
        .post('/api/v1/me/collections')
        .set('Authorization', bearer(app, owner))
        .send({ name })
        .expect(400);
    }
    await http()
      .post('/api/v1/me/collections')
      .set('Authorization', bearer(app, owner))
      .send({ name: 'Spoof', userId: other.id })
      .expect(400);
    for (const query of ['userId=' + owner.id, 'page=0', 'limit=31']) {
      await http()
        .get('/api/v1/me/collections?' + query)
        .set('Authorization', bearer(app, other))
        .expect(400);
    }
    await detail(id, other).expect(404);
    await http()
      .patch(`/api/v1/me/collections/${id}`)
      .set('Authorization', bearer(app, other))
      .send({ name: 'Not mine' })
      .expect(404);
    await http()
      .delete(`/api/v1/me/collections/${id}`)
      .set('Authorization', bearer(app, other))
      .expect(404);
    await add(id, other).expect(404);
    await http()
      .delete(`/api/v1/me/collections/${id}/materials/${materialId}`)
      .set('Authorization', bearer(app, other))
      .expect(404);
    expect((await detail(id).expect(200)).body.collection.name).toBe(
      'Private name',
    );
    await http()
      .post('/api/v1/me/collections')
      .send({ name: 'Anonymous' })
      .expect(401);
    await http()
      .patch(`/api/v1/me/collections/${id}`)
      .send({ name: 'Anonymous' })
      .expect(401);
    await http().delete(`/api/v1/me/collections/${id}`).expect(401);
    await http()
      .put(`/api/v1/me/collections/${id}/materials/${materialId}`)
      .expect(401);
  });

  it('auto-saves, deduplicates, renames and removes membership or collections without deleting bookmarks or public content', async () => {
    const id = await create('New');
    const publicBefore = await http()
      .get(`/api/v1/materials/${materialId}`)
      .expect(200);
    const profileOwner = await prisma.user.findUniqueOrThrow({
      where: { id: owner.id },
      select: { username: true },
    });
    const publicProfileBefore = await http()
      .get(`/api/v1/profiles/${encodeURIComponent(profileOwner.username)}`)
      .expect(200);
    expect(
      (
        await http()
          .get(`/api/v1/materials/${materialId}/viewer-state`)
          .set('Authorization', bearer(app, owner))
          .expect(200)
      ).body.isSaved,
    ).toBe(false);
    await Promise.all(Array.from({ length: 8 }, () => add(id).expect(200)));
    const populated = await detail(id).expect(200);
    expect(populated.body.meta.total).toBe(1);
    expect(populated.body.data[0].id).toBe(materialId);
    expect(populated.headers['cache-control']).toBe('private, no-store');
    const renamed = await http()
      .patch(`/api/v1/me/collections/${id}`)
      .set('Authorization', bearer(app, owner))
      .send({ name: '  Exam resources  ' })
      .expect(200);
    expect(renamed.body.name).toBe('Exam resources');
    expect(Date.parse(renamed.body.updatedAt)).toBeGreaterThanOrEqual(
      Date.parse(populated.body.collection.updatedAt),
    );
    await http()
      .delete(`/api/v1/me/collections/${id}/materials/${materialId}`)
      .set('Authorization', bearer(app, owner))
      .expect(200);
    expect((await detail(id).expect(200)).body.meta.total).toBe(0);
    expect(
      (
        await http()
          .get(`/api/v1/materials/${materialId}/viewer-state`)
          .set('Authorization', bearer(app, owner))
          .expect(200)
      ).body.isSaved,
    ).toBe(true);
    await add(id).expect(200);
    await http()
      .delete(`/api/v1/me/collections/${id}`)
      .set('Authorization', bearer(app, owner))
      .expect(200);
    await detail(id).expect(404);
    expect(
      (
        await http()
          .get(`/api/v1/materials/${materialId}/viewer-state`)
          .set('Authorization', bearer(app, owner))
          .expect(200)
      ).body.isSaved,
    ).toBe(true);
    expect(
      (await http().get(`/api/v1/materials/${materialId}`).expect(200)).body,
    ).toEqual(publicBefore.body);
    expect(
      (
        await http()
          .get(`/api/v1/profiles/${encodeURIComponent(profileOwner.username)}`)
          .expect(200)
      ).body,
    ).toEqual(publicProfileBefore.body);
    await unsave().expect(200);
  });

  it('filters current visibility from both counts and material pages and never adds unavailable content', async () => {
    const id = await create('Availability');
    await add(id).expect(200);
    for (const publicationStatus of [
      'PENDING_REVIEW',
      'HIDDEN',
      'REMOVED',
      'REJECTED',
    ] as const) {
      await prisma.material.update({
        where: { id: materialId },
        data: {
          publicationStatus,
          hiddenAt: publicationStatus === 'HIDDEN' ? new Date() : null,
        },
      });
      await add(id).expect(404);
      const hidden = await detail(id).expect(200);
      expect(hidden.body.data).toEqual([]);
      expect(hidden.body.collection.resourceCount).toBe(0);
      const list = await http()
        .get('/api/v1/me/collections')
        .set('Authorization', bearer(app, owner))
        .expect(200);
      const row = (
        list.body.data as { id: string; resourceCount: number }[]
      ).find((c) => c.id === id);
      expect(row?.resourceCount).toBe(0);
    }
    await prisma.material.update({
      where: { id: materialId },
      data: { publicationStatus: 'PUBLISHED', hiddenAt: null },
    });
    expect((await detail(id).expect(200)).body.collection.resourceCount).toBe(
      1,
    );
    await unsave(1).expect(200);
  });
  it('serializes simultaneous auto-save and unsave without losing membership or returning a server error', async () => {
    const id = await create('Concurrent lifecycle');
    const [addition, removal] = await Promise.all([add(id), unsave()]);
    expect(addition.status).toBe(200);
    expect([200, 409]).toContain(removal.status);
    expect((await detail(id).expect(200)).body.meta.total).toBe(1);
    expect(
      (
        await http()
          .get(`/api/v1/materials/${materialId}/viewer-state`)
          .set('Authorization', bearer(app, owner))
          .expect(200)
      ).body.isSaved,
    ).toBe(true);
    await unsave(1).expect(200);
    const page = await http()
      .get('/api/v1/me/collections?page=2&limit=1')
      .set('Authorization', bearer(app, owner))
      .expect(200);
    expect(page.body.data).toHaveLength(1);
    expect(page.body.meta.page).toBe(2);
  });
  it('returns owner-only membership flags for all candidate results, including members outside the current editor page', async () => {
    const id = await create('Candidate membership');
    const elsewhere = await create('Another collection');
    const token = `candidate${randomUUID().replaceAll('-', '')}`;
    const ids = Array.from({ length: 8 }, () => randomUUID());
    await prisma.material.createMany({
      data: ids.map((id, index) => ({
        id,
        title: `${token} resource ${index}`,
        searchKey: normalizeSearchKey(`${token} resource ${index}`),
        authorId: other.id,
        subjectId,
        resourceType: 'APUNTE',
        fileType: 'pdf',
        fileSize: 10,
        fileUrl: '/candidate.pdf',
      })),
    });
    await Promise.all(
      ids
        .slice(0, 7)
        .map((material) =>
          http()
            .put(`/api/v1/me/collections/${id}/materials/${material}`)
            .set('Authorization', bearer(app, owner))
            .expect(200),
        ),
    );
    await http()
      .put(`/api/v1/me/collections/${elsewhere}/materials/${ids[7]}`)
      .set('Authorization', bearer(app, owner))
      .expect(200);
    const currentPage = await detail(id).expect(200);
    const visibleIds = new Set(
      (currentPage.body.data as { id: string }[]).map((row) => row.id),
    );
    expect(currentPage.body.data).toHaveLength(6);
    const offPage = ids
      .slice(0, 7)
      .find((material) => !visibleIds.has(material));
    expect(offPage).toBeDefined();
    const url = `/api/v1/me/collections/${id}/candidates?search=${token}&limit=30`;
    await http().get(url).expect(401);
    await http().get(url).set('Authorization', bearer(app, other)).expect(404);
    await http()
      .get(`${url}&userId=${other.id}`)
      .set('Authorization', bearer(app, owner))
      .expect(400);
    const publicBefore = await http()
      .get(`/api/v1/materials?search=${token}&limit=30&sort=RECENT`)
      .expect(200);
    const response = await http()
      .get(url)
      .set('Authorization', bearer(app, owner))
      .expect(200);
    expect(response.headers['cache-control']).toBe('private, no-store');
    const rows = response.body.data as { id: string; inCollection: boolean }[];
    expect(response.body.meta.total).toBe(8);
    expect(rows.find((row) => row.id === offPage)?.inCollection).toBe(true);
    expect(rows.filter((row) => row.inCollection)).toHaveLength(7);
    expect(rows.find((row) => row.id === ids[7])?.inCollection).toBe(false);
    expect(
      (
        await http()
          .get(`/api/v1/materials?search=${token}&limit=30&sort=RECENT`)
          .expect(200)
      ).body,
    ).toEqual(publicBefore.body);
    expect(
      (publicBefore.body.data as Record<string, unknown>[]).every(
        (row) => !('inCollection' in row),
      ),
    ).toBe(true);
  });
});
