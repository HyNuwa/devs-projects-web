import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { normalizeSearchKey } from '../src/common/search/search-key';
import { UNJU_UNIVERSITY_ID } from '../src/modules/institutions/institutions.constants';
import type { PrismaService } from '../src/prisma/prisma.service';
import { createE2eApp, createUser } from './support/e2e-app';

describe('literal discovery suggestions (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  const facultyId = randomUUID();
  let authorId: string;
  const match = 'Z ÁlG_1 100%';
  const suggestions = (q: string, scope?: 'subjects') =>
    request(app.getHttpServer())
      .get('/api/v1/discovery/suggestions')
      .query({ q, facultyId, limit: 5, ...(scope ? { scope } : {}) });

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
    await prisma.faculty.create({
      data: {
        id: facultyId,
        universityId: UNJU_UNIVERSITY_ID,
        name: `Facultad ${facultyId}`,
        shortName: facultyId.slice(0, 8),
      },
    });
    ({ id: authorId } = await createUser(prisma));

    const names = [
      ...Array.from({ length: 6 }, (_, i) => `A algX1 1000 ${i}`),
      match,
    ];
    for (const name of names) {
      const searchKey = normalizeSearchKey(name);
      await prisma.subject.create({
        data: {
          name,
          searchKey,
          facultyId,
          materials: {
            create: {
              title: name,
              searchKey,
              fileUrl: 'https://drive.example.com/e2e',
              fileType: 'pdf',
              fileSize: 1000n,
              authorId,
              publicationStatus: 'PUBLISHED',
            },
          },
        },
      });
    }
  });

  afterAll(async () => {
    if (!app) return;
    try {
      await prisma.material.deleteMany({ where: { subject: { facultyId } } });
      await prisma.subject.deleteMany({ where: { facultyId } });
      await prisma.faculty.deleteMany({ where: { id: facultyId } });
      if (authorId) await prisma.user.delete({ where: { id: authorId } });
    } finally {
      await app.close();
    }
  });

  it.each(['_', '%', '100%', 'alg_1'])(
    'finds literal %s before applying the suggestion limit',
    async (q) => {
      const { body } = await suggestions(q).expect(200);
      expect
        .soft(body.subjects)
        .toEqual([expect.objectContaining({ kind: 'SUBJECT', name: match })]);
      expect
        .soft(body.materials)
        .toEqual([expect.objectContaining({ kind: 'MATERIAL', title: match })]);
    },
  );

  it('also finds literal matches in the subjects-only scope', async () => {
    const { body } = await suggestions('ALG_1', 'subjects').expect(200);
    expect(body).toEqual({
      subjects: [expect.objectContaining({ kind: 'SUBJECT', name: match })],
      materials: [],
      events: [],
      classifieds: [],
    });
  });

  it('returns no suggestions when the literal fragment is absent', async () => {
    const { body } = await suggestions('200%').expect(200);
    expect(body).toEqual({
      subjects: [],
      materials: [],
      events: [],
      classifieds: [],
    });
  });

  it('rejects a blank query', async () => {
    await suggestions(' ').expect(400);
  });
});
