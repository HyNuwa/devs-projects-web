import type { NestExpressApplication } from '@nestjs/platform-express';
import * as sharpModule from 'sharp';
import request from 'supertest';
import { afterAll, beforeAll, describe, it } from 'vitest';

import { FI_UNJU_FACULTY_ID } from '../src/modules/institutions/institutions.constants';
import type { PrismaService } from '../src/prisma/prisma.service';
import { bearer, createE2eApp, createUser } from './support/e2e-app';

const sharp = sharpModule.default ?? sharpModule;

describe('current role for an existing access token (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
  });

  afterAll(async () => {
    await app?.close();
  });

  const http = () => request(app.getHttpServer());

  async function existingSession() {
    const user = await createUser(prisma);
    const access = bearer(app, user);
    const superadmin = bearer(app, await createUser(prisma, 'SUPERADMIN'));
    const setRole = (role: 'ADMIN' | 'USER') =>
      http()
        .patch(`/api/v1/admin/users/${user.id}/role`)
        .set('Authorization', superadmin)
        .send({ role })
        .expect(200);
    return { access, setRole };
  }

  it('uses the current role on the required-session admin list', async () => {
    const { access, setRole } = await existingSession();
    const list = () =>
      http().get('/api/v1/admin/users').set('Authorization', access);

    await list().expect(403);
    await setRole('ADMIN');
    await list().expect(200);
    await setRole('USER');
    await list().expect(403);
  });

  it('uses the current role on the optional-session classified photo', async () => {
    const { access, setRole } = await existingSession();
    const author = await createUser(prisma);
    const picture = await sharp({
      create: { width: 12, height: 8, channels: 3, background: 'red' },
    })
      .png()
      .toBuffer();
    const { body } = await http()
      .post('/api/v1/classifieds')
      .set('Authorization', bearer(app, author))
      .field(
        'payload',
        JSON.stringify({
          facultyId: FI_UNJU_FACULTY_ID,
          intent: 'SELL',
          title: 'Calculadora científica en buen estado',
          description: 'La usé en primer año y todavía funciona bien.',
          category: 'CALCULATORS',
          condition: 'Como nueva',
          priceMode: 'FIXED',
          price: 12000,
          contactMethod: 'EMAIL',
          contactValue: 'test-contact@example.com',
          confirmed: true,
        }),
      )
      .attach('images', picture, {
        filename: 'foto.png',
        contentType: 'image/png',
      })
      .expect(201);
    const notice = body as { id: string; photos: { id: string }[] };
    await prisma.classifiedNotice.update({
      where: { id: notice.id },
      data: { status: 'REMOVED' },
    });
    const photo = `/api/v1/classifieds/${notice.id}/photos/${notice.photos[0].id}`;
    const view = () => http().get(photo).set('Authorization', access);

    await view().expect(404);
    await setRole('ADMIN');
    await view()
      .expect(200)
      .expect('Content-Type', /image\/webp/);
    await setRole('USER');
    await view().expect(404);
  });
});
