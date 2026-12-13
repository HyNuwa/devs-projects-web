import type { NestExpressApplication } from '@nestjs/platform-express';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { PrismaService } from '../src/prisma/prisma.service';
import { createE2eApp, createUser } from './support/e2e-app';

const PASSWORD = 'ClaveE2e123!';

describe('session refresh (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
  });

  afterAll(async () => {
    await app.close();
  });

  function cookieNamed(response: request.Response, name: string) {
    const cookies = ([] as string[]).concat(
      (response.headers['set-cookie'] as unknown as string[]) ?? [],
    );
    return cookies.find((value) => value.startsWith(`${name}=`))?.split(';')[0];
  }

  it('answers 401 when the browser has no refresh cookie, so the client ends the session', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .expect(401);

    expect(cookieNamed(response, 'access_token')).toBeUndefined();
  });

  it('rotates a valid refresh cookie into a new session', async () => {
    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    const student = await createUser(prisma, 'USER', { passwordHash });
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: student.email, password: PASSWORD })
      .expect(201);
    const refreshCookie = cookieNamed(login, 'refresh_token')!;

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', refreshCookie)
      .expect(201);

    expect(cookieNamed(response, 'access_token')).toBeDefined();
    expect(cookieNamed(response, 'refresh_token')).not.toBe(refreshCookie);
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', refreshCookie)
      .expect(401);
  });

  it('handles concurrent refresh calls with the same cookie atomically without 500s', async () => {
    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    const student = await createUser(prisma, 'USER', { passwordHash });
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: student.email, password: PASSWORD })
      .expect(201);
    const refreshCookie = cookieNamed(login, 'refresh_token')!;

    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app.getHttpServer())
          .post('/api/v1/auth/refresh')
          .set('Cookie', refreshCookie),
      ),
    );

    const statuses = responses.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 401, 401, 401, 401]);

    const winner = responses.find((r) => r.status === 201)!;
    const nextRefreshCookie = cookieNamed(winner, 'refresh_token')!;
    expect(nextRefreshCookie).toBeDefined();
    expect(nextRefreshCookie).not.toBe(refreshCookie);

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', nextRefreshCookie)
      .expect(201);
  });
});
