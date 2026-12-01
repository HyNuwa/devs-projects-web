import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { normalizeEventTitle } from '../src/modules/events/event-rules';
import type { PrismaService } from '../src/prisma/prisma.service';
import {
  bearer,
  createE2eApp,
  createUser,
  type E2eUser,
} from './support/e2e-app';

const DAY_MS = 24 * 3_600_000;

/**
 * The full evento a moderator decides on: every flyer, the cost, the cupo and
 * the audiencia, not only the cover (review report finding 4).
 */
describe('Evento caso preview (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());

  const tag = randomUUID().slice(0, 6).toUpperCase();
  let universityId: string;
  let facultyId: string;
  let moderator: E2eUser;

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
    ({ id: universityId } = await prisma.university.create({
      data: { name: `Universidad vista ${tag}`, shortName: `UV${tag}` },
      select: { id: true },
    }));
    ({ id: facultyId } = await prisma.faculty.create({
      data: { universityId, name: `Facultad FI ${tag}`, shortName: 'FI' },
      select: { id: true },
    }));
    moderator = await createUser(
      prisma,
      'MODERATOR',
      {},
      { faculties: [facultyId] },
    );
  });

  afterAll(async () => {
    await prisma.event.deleteMany({ where: { facultyId } });
    await prisma.moderatorScope.deleteMany({ where: { facultyId } });
    await prisma.faculty.deleteMany({ where: { universityId } });
    await prisma.university.delete({ where: { id: universityId } });
    await app.close();
  });

  it('returns every flyer in order with the price note, cupo and audiencia', async () => {
    const title = `Hackatón ${randomUUID().slice(0, 8)}`;
    const event = await prisma.event.create({
      data: {
        authorId: (await createUser(prisma)).id,
        facultyId,
        title,
        normalizedTitle: normalizeEventTitle(title),
        description:
          'Una competencia de programación por equipos para estudiantes.',
        category: 'COMPETITION',
        audience: 'OPEN',
        modality: 'IN_PERSON',
        place: 'Aula Magna',
        capacity: 40,
        isFree: false,
        priceNote: 'Bono contribución $2000',
        dates: { create: [{ startsAt: new Date(Date.now() + 7 * DAY_MS) }] },
        images: {
          create: [
            { position: 2, path: '/uploads/events/p/2-c.webp' },
            { position: 0, path: '/uploads/events/p/0-a.webp' },
            { position: 1, path: '/uploads/events/p/1-b.webp' },
          ],
        },
      },
    });
    await http()
      .post('/api/v1/reports')
      .set('Authorization', bearer(app, await createUser(prisma)))
      .send({
        targetType: 'EVENT',
        targetId: event.id,
        reason: 'NO_RELACIONADO',
      })
      .expect(202);
    const caso = await prisma.moderationCase.findFirstOrThrow({
      where: { eventId: event.id, status: 'OPEN' },
    });

    const response = await http()
      .get(`/api/v1/moderation/cases/${caso.id}`)
      .set('Authorization', bearer(app, moderator));

    expect(response.status).toBe(200);
    expect(response.body.target).toMatchObject({
      type: 'EVENT',
      cover: '/uploads/events/p/0-a.webp',
      images: [
        { path: '/uploads/events/p/0-a.webp', position: 0 },
        { path: '/uploads/events/p/1-b.webp', position: 1 },
        { path: '/uploads/events/p/2-c.webp', position: 2 },
      ],
      isFree: false,
      priceNote: 'Bono contribución $2000',
      capacity: 40,
      audience: 'OPEN',
    });
  });
});
