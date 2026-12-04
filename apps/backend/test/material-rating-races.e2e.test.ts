import type { NestExpressApplication } from '@nestjs/platform-express';
import { setTimeout as delay } from 'node:timers/promises';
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

describe('POST /materials/:id/rate under concurrent writes (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let subjectId: string;
  let author: E2eUser;
  let firstRater: E2eUser;
  let secondRater: E2eUser;
  const gate = 18002;

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
    ({ id: subjectId } = await createSubject(prisma));
    [author, firstRater, secondRater] = await Promise.all(
      Array.from({ length: 3 }, () => createUser(prisma)),
    );

    // Pause the first summary write before it takes any row lock. The second
    // write can pass the trigger unless the application already holds the row.
    await prisma.$executeRaw`
      CREATE FUNCTION e2e_gate_material_rating() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        IF pg_try_advisory_xact_lock(18001) THEN
          PERFORM pg_advisory_xact_lock(18002);
        END IF;
        RETURN NULL;
      END
      $$
    `;
    await prisma.$executeRaw`
      CREATE TRIGGER e2e_gate_material_rating BEFORE UPDATE OF avg_rating
      ON materials FOR EACH STATEMENT EXECUTE FUNCTION e2e_gate_material_rating()
    `;
  });

  afterAll(async () => {
    if (!app) return;
    try {
      await prisma.$executeRaw`DROP TRIGGER IF EXISTS e2e_gate_material_rating ON materials`;
      await prisma.$executeRaw`DROP FUNCTION IF EXISTS e2e_gate_material_rating()`;
      if (subjectId) {
        await prisma.material.deleteMany({ where: { subjectId } });
        await prisma.subject.delete({ where: { id: subjectId } });
      }
    } finally {
      await app.close();
    }
  });

  const rate = (id: string, rater: E2eUser, rating: number) =>
    request(app.getHttpServer())
      .post(`/api/v1/materials/${id}/rate`)
      .set('Authorization', bearer(app, rater))
      .send({ rating })
      .then((response) => response);

  async function waitFor(check: () => Promise<boolean>, message: string) {
    const deadline = Date.now() + 4_000;
    do {
      if (await check()) return;
      await delay(20);
    } while (Date.now() < deadline);
    throw new Error(message);
  }

  async function waitingWriter() {
    const [writer] = await prisma.$queryRaw<{ pid: number }[]>`
      SELECT pid FROM pg_locks
      WHERE locktype = 'advisory' AND classid = 0 AND objid = ${gate}::oid
        AND database = (SELECT oid FROM pg_database WHERE datname = current_database())
        AND NOT granted
    `;
    return writer?.pid;
  }

  it.each([
    { scenario: 'distinct raters', sameRater: false, count: 2, average: 3 },
    { scenario: 'the same rater', sameRater: true, count: 1, average: 5 },
  ])(
    'keeps the summary current for $scenario',
    async ({ sameRater, count, average }) => {
      const { id } = await prisma.material.create({
        data: {
          title: 'Parcial para calificar',
          fileUrl: 'https://drive.example.com/rate',
          fileType: 'pdf',
          fileSize: 10,
          authorId: author.id,
          subjectId,
          resourceType: 'PARCIAL',
        },
        select: { id: true },
      });
      if (sameRater) expect((await rate(id, firstRater, 3)).status).toBe(201);

      const responses: Promise<request.Response>[] = [];
      try {
        await prisma.$transaction(
          async (tx) => {
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(${gate}::bigint)`;
            responses.push(rate(id, firstRater, 1));

            let writer: number | undefined;
            await waitFor(async () => {
              writer = await waitingWriter();
              return writer !== undefined;
            }, 'The first rating never reached the summary write gate');

            let secondFinished = false;
            responses.push(
              rate(id, sameRater ? firstRater : secondRater, 5).finally(() => {
                secondFinished = true;
              }),
            );
            await waitFor(async () => {
              const [row] = await prisma.$queryRaw<{ blocked: boolean }[]>`
              SELECT EXISTS (
                SELECT 1 FROM pg_stat_activity
                WHERE datname = current_database()
                  AND ${writer}::int = ANY(pg_blocking_pids(pid))
              ) AS blocked
            `;
              return secondFinished || row.blocked;
            }, 'The second rating neither completed nor waited for the first');
          },
          { timeout: 12_000 },
        );
      } finally {
        await Promise.allSettled(responses);
      }
      expect(
        (await Promise.all(responses)).map(({ status }) => status),
      ).toEqual([201, 201]);

      const ratings = await prisma.materialRating.aggregate({
        where: { materialId: id },
        _avg: { rating: true },
        _count: true,
      });
      expect({ count: ratings._count, average: ratings._avg.rating }).toEqual({
        count,
        average,
      });

      const material = await prisma.material.findUniqueOrThrow({
        where: { id },
      });
      expect({
        count: material.ratingCount,
        average: material.avgRating.toNumber(),
      }).toEqual({ count: ratings._count, average: ratings._avg.rating });
    },
  );
});
