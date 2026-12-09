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

describe('private derived Mochila activity (PostgreSQL)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let owner: E2eUser;
  let other: E2eUser;
  let voter: E2eUser;
  let subjectId: string;
  let materialId: string;
  const http = () => request(app.getHttpServer());
  const visit = (user = owner) =>
    http()
      .post('/api/v1/me/mochila/visit')
      .set('Authorization', bearer(app, user))
      .send({});
  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
    await app.listen(0, '127.0.0.1');
    owner = await createUser(prisma);
    other = await createUser(prisma);
    voter = await createUser(prisma);
    ({ id: subjectId } = await createSubject(prisma));
    await prisma.subject.update({
      where: { id: subjectId },
      data: { code: `NEWS-${subjectId.slice(0, 8)}` },
    });
    ({ id: materialId } = await prisma.material.create({
      data: {
        title: 'Owned contribution',
        authorId: owner.id,
        subjectId,
        resourceType: 'APUNTE',
        fileType: 'pdf',
        fileSize: 10,
        fileUrl: '/news.pdf',
      },
    }));
    await prisma.materialHelpfulness.createMany({
      data: [
        { userId: other.id, materialId },
        { userId: voter.id, materialId },
      ],
    });
  });
  afterAll(async () => {
    await prisma.material.deleteMany({ where: { subjectId } });
    await prisma.subject.delete({ where: { id: subjectId } });
    await prisma.user.deleteMany({
      where: { id: { in: [owner.id, other.id, voter.id] } },
    });
    await app.close();
  });
  it('requires authentication and shows the first actual total without more, then no unchanged line', async () => {
    await http().post('/api/v1/me/mochila/visit').send({}).expect(401);
    const first = await visit().expect(200);
    expect(first.headers['cache-control']).toBe('private, no-store');
    expect(first.body).toMatchObject({
      total: 1,
      items: [
        {
          id: materialId,
          title: 'Owned contribution',
          count: 2,
          firstVisit: true,
        },
      ],
    });
    expect((await visit().expect(200)).body).toMatchObject({
      items: [],
      total: 0,
    });
    expect((await visit(other).expect(200)).body).toMatchObject({
      items: [],
      total: 0,
    });
  });
  it('derives a private paginated feed across followed subjects without marking visits or exposing people', async () => {
    const baseline = new Date(Date.now() - 3 * 86400000);
    const old = new Date(baseline.getTime() - 86400000);
    const fresh = new Date(baseline.getTime() + 86400000);
    await prisma.subjectFollow.create({
      data: { userId: owner.id, subjectId, lastViewedAt: baseline },
    });
    await prisma.material.update({
      where: { id: materialId },
      data: { createdAt: old },
    });
    const add = (
      title: string,
      status: 'PUBLISHED' | 'PENDING_REVIEW' | 'HIDDEN' | 'REMOVED',
      createdAt: Date,
      isDeleted = false,
    ) =>
      prisma.material.create({
        data: {
          title,
          publicationStatus: status,
          createdAt,
          isDeleted,
          hiddenAt: status === 'HIDDEN' ? new Date() : null,
          statusChangedAt: new Date(),
          subjectId,
          authorId: other.id,
          resourceType: 'PARCIAL',
          fileType: 'pdf',
          fileSize: 10,
          fileUrl: '/news.pdf',
        },
      });
    const visible = await add('New public material', 'PUBLISHED', fresh);
    await Promise.all([
      add('Old restored item', 'PUBLISHED', old),
      add('Old pending now public', 'PUBLISHED', old),
      add('Pending', 'PENDING_REVIEW', fresh),
      add('Hidden', 'HIDDEN', fresh),
      add('Removed', 'REMOVED', fresh),
      add('Deleted', 'PUBLISHED', fresh, true),
    ]);
    const review = await prisma.courseReview.create({
      data: {
        userId: other.id,
        subjectId,
        recommendation: 4,
        isAnonymous: true,
        comment: 'Private identity must not be selected',
        createdAt: fresh,
      },
    });
    const exam = await prisma.examExperience.create({
      data: {
        userId: other.id,
        subjectId,
        year: 2026,
        format: 'ESCRITO',
        isAnonymous: true,
        createdAt: fresh,
      },
    });
    await prisma.courseReview.create({
      data: {
        userId: other.id,
        subjectId,
        recommendation: 4,
        publicationStatus: 'PENDING_REVIEW',
        createdAt: fresh,
      },
    });
    const get = (query = '', user = owner) =>
      http()
        .get('/api/v1/me/mochila/news' + query)
        .set('Authorization', bearer(app, user));
    await http().get('/api/v1/me/mochila/news').expect(401);
    await get('?userId=' + other.id).expect(400);
    await get('?page=0').expect(400);
    await get('?limit=31').expect(400);
    const full = await get().expect(200);
    expect(full.headers['cache-control']).toBe('private, no-store');
    expect(full.body.meta).toMatchObject({ total: 3, totalPages: 1 });
    expect(
      (full.body.data as { id: string }[]).map((row) => row.id).sort(),
    ).toEqual([visible.id, review.id, exam.id].sort());
    expect(
      (full.body.data as { kind: string }[]).map((row) => row.kind),
    ).toEqual(['COURSE_REVIEW', 'EXAM_EXPERIENCE', 'MATERIAL']);
    expect(JSON.stringify(full.body)).not.toContain(other.id);
    expect(JSON.stringify(full.body)).not.toContain(other.email);
    expect(JSON.stringify(full.body)).not.toContain('Private identity');
    expect((await get('', other).expect(200)).body.meta.total).toBe(0);
    const p1 = await get('?limit=2').expect(200);
    const p2 = await get('?limit=2&page=2').expect(200);
    expect([...p1.body.data, ...p2.body.data]).toEqual(full.body.data);
    expect((await get('?page=99').expect(200)).body).toMatchObject({
      data: [],
      meta: { total: 3, page: 99 },
    });
    expect(
      (
        await prisma.subjectFollow.findUniqueOrThrow({
          where: { userId_subjectId: { userId: owner.id, subjectId } },
        })
      ).lastViewedAt,
    ).toEqual(baseline);
    await http()
      .post('/api/v1/subjects/' + subjectId + '/study-view')
      .set('Authorization', bearer(app, owner))
      .expect(200);
    expect((await get().expect(200)).body.data).toEqual([]);
  });

  it('uses positive net changes rather than newly recreated vote rows, and advances lower baselines', async () => {
    const extra1 = await createUser(prisma);
    const extra2 = await createUser(prisma);
    try {
      await prisma.materialHelpfulness.createMany({
        data: [
          { userId: extra1.id, materialId },
          { userId: extra2.id, materialId },
        ],
      });
      expect((await visit().expect(200)).body.items).toMatchObject([
        { id: materialId, count: 2, firstVisit: false },
      ]);
      await prisma.materialHelpfulness.deleteMany({
        where: { materialId, userId: { not: voter.id } },
      });
      expect((await visit().expect(200)).body).toMatchObject({
        items: [],
        total: 0,
      });
      expect(
        (
          await prisma.materialImpactSnapshot.findUniqueOrThrow({
            where: { userId_materialId: { userId: owner.id, materialId } },
          })
        ).helpfulCount,
      ).toBe(1);
      await prisma.materialHelpfulness.create({
        data: { userId: other.id, materialId },
      });
      expect((await visit().expect(200)).body.items).toMatchObject([
        { id: materialId, count: 1, firstVisit: false },
      ]);
      // A remove/re-add changes createdAt, but not the total or the net impact.
      await prisma.materialHelpfulness.deleteMany({
        where: { materialId, userId: other.id },
      });
      await prisma.materialHelpfulness.create({
        data: { userId: other.id, materialId },
      });
      expect((await visit().expect(200)).body.items).toEqual([]);
    } finally {
      await prisma.user.deleteMany({
        where: { id: { in: [extra1.id, extra2.id] } },
      });
    }
  });
  it('serializes concurrent visits, rejects owner injection without mutation and leaves public reads unchanged', async () => {
    const extra = await createUser(prisma);
    try {
      await prisma.materialHelpfulness.create({
        data: { userId: extra.id, materialId },
      });
      const before = await prisma.materialImpactSnapshot.findMany({
        where: { userId: owner.id },
      });
      await http()
        .post('/api/v1/me/mochila/visit')
        .set('Authorization', bearer(app, other))
        .send({ userId: owner.id })
        .expect(400);
      await http()
        .post('/api/v1/me/mochila/visit?userId=' + owner.id)
        .set('Authorization', bearer(app, other))
        .send({})
        .expect(400);
      expect(
        await prisma.materialImpactSnapshot.findMany({
          where: { userId: owner.id },
        }),
      ).toEqual(before);
      const profileOwner = await prisma.user.findUniqueOrThrow({
        where: { id: owner.id },
        select: { username: true },
      });
      const publicProfileBefore = await http()
        .get('/api/v1/profiles/' + encodeURIComponent(profileOwner.username))
        .expect(200);
      const publicBefore = await http()
        .get('/api/v1/materials/' + materialId)
        .expect(200);
      const all = await Promise.all(
        Array.from({ length: 8 }, () => visit().expect(200)),
      );
      expect(all.flatMap((r) => r.body.items)).toMatchObject([
        { id: materialId, count: 1, firstVisit: false },
      ]);
      expect(JSON.stringify(all.map((r) => r.body))).not.toContain(extra.id);
      expect(
        (
          await http()
            .get('/api/v1/materials/' + materialId)
            .expect(200)
        ).body,
      ).toEqual(publicBefore.body);
      expect(
        (
          await http()
            .get(
              '/api/v1/profiles/' + encodeURIComponent(profileOwner.username),
            )
            .expect(200)
        ).body,
      ).toEqual(publicProfileBefore.body);
      expect((await visit(other).expect(200)).body.items).not.toContainEqual(
        expect.objectContaining({ id: materialId }),
      );
    } finally {
      await prisma.user.delete({ where: { id: extra.id } });
    }
  });
  it('never reports unavailable owned content and bounds the actual positive-contribution summary', async () => {
    const ids: string[] = [];
    for (const status of [
      'PENDING_REVIEW',
      'HIDDEN',
      'REMOVED',
      'PUBLISHED',
      'PUBLISHED',
      'PUBLISHED',
      'PUBLISHED',
      'PUBLISHED',
    ] as const) {
      const m = await prisma.material.create({
        data: {
          title: 'Visibility ' + status,
          createdAt: new Date(Date.now() - 86400000 + ids.length * 1000),
          authorId: owner.id,
          subjectId,
          resourceType: 'APUNTE',
          fileType: 'pdf',
          fileSize: 10,
          fileUrl: '/news.pdf',
          publicationStatus: status,
          hiddenAt: status === 'HIDDEN' ? new Date() : null,
        },
      });
      ids.push(m.id);
      await prisma.materialHelpfulness.create({
        data: { userId: other.id, materialId: m.id },
      });
    }
    await prisma.material.update({
      where: { id: ids[6] },
      data: { isDeleted: true },
    });
    const result = await visit().expect(200);
    expect(result.body.total).toBe(4);
    expect(result.body.items).toHaveLength(3);
    expect(
      (result.body.items as { id: string }[]).map((row) => row.id).sort(),
    ).toEqual([ids[7], ids[5], ids[4]].sort());
    expect((await visit().expect(200)).body.items).toEqual([]);
    const saved = await prisma.materialImpactSnapshot.findMany({
      where: { userId: owner.id, materialId: { in: ids } },
    });
    expect(saved).toHaveLength(7);
  });
  it('remembers a first visit without contributions so a later new material reports an increment, not a first total', async () => {
    const newcomer = await createUser(prisma);
    let id: string | undefined;
    try {
      expect((await visit(newcomer).expect(200)).body).toMatchObject({
        items: [],
        total: 0,
      });
      ({ id } = await prisma.material.create({
        data: {
          title: 'Contribution after an empty first visit',
          authorId: newcomer.id,
          subjectId,
          resourceType: 'APUNTE',
          fileType: 'pdf',
          fileSize: 10,
          fileUrl: '/later.pdf',
        },
      }));
      await prisma.materialHelpfulness.create({
        data: { userId: other.id, materialId: id },
      });
      expect((await visit(newcomer).expect(200)).body.items).toMatchObject([
        { id, count: 1, firstVisit: false },
      ]);
    } finally {
      if (id) await prisma.material.delete({ where: { id } });
      await prisma.user.delete({ where: { id: newcomer.id } });
    }
  });
});
