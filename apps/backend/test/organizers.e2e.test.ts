import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { FI_UNJU_FACULTY_ID } from '../src/modules/institutions/institutions.constants';
import type { PrismaService } from '../src/prisma/prisma.service';
import {
  bearer,
  createE2eApp,
  createUser,
  type E2eUser,
} from './support/e2e-app';

describe('Organizadores (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let owner: E2eUser;
  let admin: E2eUser;
  let moderator: E2eUser;
  let outsider: E2eUser;
  let member: E2eUser;
  const organizations = '/api/v1/organizations';
  const staff = '/api/v1/moderation/organizations';
  const history = '/api/v1/moderation/history';
  const body = {
    name: 'Club de Programación',
    contact: 'club@example.test',
    facultyId: FI_UNJU_FACULTY_ID,
  };

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
    owner = await createUser(prisma);
    admin = await createUser(prisma, 'ADMIN');
    moderator = await createUser(prisma, 'MODERATOR');
    outsider = await createUser(prisma, 'MODERATOR', {}, { faculties: [] });
    member = await createUser(prisma);
  });

  afterAll(async () => {
    await app?.close();
  });

  function api(
    method: 'get' | 'post' | 'delete' | 'put',
    path: string,
    as: E2eUser,
  ) {
    return request(app.getHttpServer())
      [method](path)
      .set('Authorization', bearer(app, as));
  }

  it('caps publication points and awards popularity once across concurrent marks', async () => {
    const author = await createUser(prisma);
    const events = '/api/v1/events';
    const startsAt = new Date(Date.now() + 2 * 24 * 3_600_000).toISOString();
    const ids: string[] = [];
    for (let i = 0; i < 5; i++) {
      const result = await api('post', events, author)
        .send({
          title: `Encuentro de programación ${i}`,
          description:
            'Un encuentro práctico de programación para estudiantes.',
          category: 'WORKSHOP',
          facultyId: FI_UNJU_FACULTY_ID,
          audience: 'FACULTY',
          modality: 'IN_PERSON',
          place: 'Aula 15',
          dates: [{ startsAt }],
          confirmed: true,
        })
        .expect(201);
      ids.push(result.body.event.id as string);
    }
    const points = () =>
      prisma.pointTransaction.findMany({
        where: { userId: author.id },
        orderBy: { createdAt: 'asc' },
      });
    expect(
      (await points()).map(({ reason, amount }) => ({ reason, amount })),
    ).toEqual(
      Array.from({ length: 4 }, () => ({
        reason: 'EVENT_PUBLISHED',
        amount: 5,
      })),
    );
    const [eventId] = ids;
    const interested: E2eUser[] = [];
    for (let i = 0; i < 21; i++) interested.push(await createUser(prisma));
    const interest = `${events}/${eventId}/interest`;
    for (const user of interested.slice(0, 19))
      await api('put', interest, user).expect(200);
    await Promise.all(
      interested
        .slice(19)
        .map((user) => api('put', interest, user).expect(200)),
    );
    const hasBadge = async () => {
      const { body: result } = await api(
        'get',
        '/api/v1/me/badges',
        author,
      ).expect(200);
      const earned = (result as { earned: { slug: string }[] }).earned;
      return earned.some(({ slug }) => slug === 'anfitrion');
    };
    expect(await hasBadge()).toBe(true);
    for (const user of interested.slice(19))
      await api('delete', interest, user).expect(200);
    expect(await hasBadge()).toBe(false);
    await api('put', interest, interested[19]).expect(200);
    const popular = () =>
      points().then((rows) =>
        rows.filter(({ reason }) => reason === 'EVENT_POPULAR'),
      );
    expect((await popular()).map(({ amount }) => amount)).toEqual([5]);
    await api('delete', `${events}/${eventId}`, author).expect(204);
    expect((await popular()).map(({ amount }) => amount)).toEqual([5, -5]);
    expect(await hasBadge()).toBe(false);
  });

  it('accepts a private pending request and reserves its decision and contact for admins', async () => {
    await api('post', organizations, owner)
      .send({ ...body, contact: 'n/a' })
      .expect(400);
    const pending = await api('post', organizations, owner)
      .send(body)
      .expect(201);
    const id = pending.body.id;
    expect(pending.body).toMatchObject({ status: 'PENDING' });
    const personal = await api('get', `${organizations}/mine`, owner).expect(
      200,
    );
    expect(personal.body).toContainEqual(
      expect.objectContaining({ id, contact: body.contact }),
    );
    const others = await api('get', `${organizations}/mine`, member).expect(
      200,
    );
    expect(others.body).not.toContainEqual(expect.objectContaining({ id }));
    await api('post', `${staff}/${id}/approve`, moderator)
      .send({ reason: 'Contacto confirmado' })
      .expect(403);
    const approved = await api('post', `${staff}/${id}/approve`, admin)
      .send({ reason: 'Contacto confirmado' })
      .expect(201);
    expect(approved.body).toMatchObject({ status: 'VERIFIED' });
    const scoped = await api('get', staff, moderator).expect(200);
    expect(scoped.body).toContainEqual(expect.objectContaining({ id }));
    expect(JSON.stringify(scoped.body)).not.toContain(body.contact);
    const audit = await api('get', `${history}?contentId=${id}`, admin).expect(
      200,
    );
    expect(audit.body.items).toContainEqual(
      expect.objectContaining({
        action: 'ORGANIZATION_APPROVED',
        organization: { id, label: body.name },
        reason: 'Contacto confirmado',
      }),
    );
    const modAudit = await api(
      'get',
      `${history}?contentId=${id}`,
      moderator,
    ).expect(200);
    expect(modAudit.body.items).toEqual([]);
  });

  it('restricts removal by scope and audits the scoped removal', async () => {
    const {
      body: { id },
    } = await api('post', organizations, owner).send(body).expect(201);
    await api('post', `${staff}/${id}/approve`, admin)
      .send({ reason: 'Contacto confirmado' })
      .expect(201);
    const { username } = await prisma.user.findUniqueOrThrow({
      where: { id: member.id },
      select: { username: true },
    });
    await api('put', `${organizations}/${id}/members`, member)
      .send({ username })
      .expect(404);
    await api('put', `${organizations}/${id}/members`, owner)
      .send({ username })
      .expect(200);
    await api('post', `${staff}/${id}/members/${member.id}/remove`, outsider)
      .send({ reason: 'Sin alcance' })
      .expect(404);
    await api('post', `${staff}/${id}/members/${member.id}/remove`, moderator)
      .send({ reason: 'Ya no integra el club' })
      .expect(201);
    const audit = await api(
      'get',
      `${history}?contentId=${id}`,
      moderator,
    ).expect(200);
    expect(audit.body.items).toContainEqual(
      expect.objectContaining({
        action: 'ORGANIZATION_MEMBER_REMOVED',
        targetUser: { username },
      }),
    );
    const outAudit = await api(
      'get',
      `${history}?contentId=${id}`,
      outsider,
    ).expect(200);
    expect(outAudit.body.items).toEqual([]);
    await api('post', `${staff}/${id}/revoke`, admin)
      .send({ reason: 'Incumplimiento' })
      .expect(201);
    await api('put', `${organizations}/${id}/members`, owner)
      .send({ username })
      .expect(409);
  });

  it('publishes authorized backing, follows it and removes it from public views on revocation', async () => {
    const {
      body: { id },
    } = await api('post', organizations, owner).send(body).expect(201);
    await api('post', `${staff}/${id}/approve`, admin)
      .send({ reason: 'Contacto confirmado' })
      .expect(201);
    const { username } = await prisma.user.findUniqueOrThrow({
      where: { id: member.id },
      select: { username: true },
    });
    await api('put', `${organizations}/${id}/members`, owner)
      .send({ username })
      .expect(200);
    const startsAt = new Date(Date.now() + 2 * 24 * 3_600_000).toISOString();
    const payload = {
      title: `Taller ${randomUUID()}`,
      description: 'Un taller práctico para aprender programación.',
      category: 'WORKSHOP',
      facultyId: FI_UNJU_FACULTY_ID,
      audience: 'FACULTY',
      modality: 'IN_PERSON',
      place: 'Aula 15',
      dates: [{ startsAt }],
      confirmed: true,
      organizationId: id,
    };
    const events = '/api/v1/events';
    await api('post', events, outsider).send(payload).expect(403);
    const prior = await api('post', events, member)
      .send({
        ...payload,
        title: 'Taller para revisar',
        registrationUrl: 'https://bit.ly/taller',
      })
      .expect(201);
    expect(prior.body.outcome).toBe('PENDING_REVIEW');
    const published = await api('post', events, member)
      .field('payload', JSON.stringify(payload))
      .expect(201);
    const eventId = published.body.event.id;
    await api('post', `${staff}/${id}/members/${member.id}/remove`, moderator)
      .send({ reason: 'Ya no integra el club' })
      .expect(201);
    await api('post', events, member)
      .send({ ...payload, title: 'Otro taller' })
      .expect(403);
    const ficha = await api('get', `${events}/${eventId}`, outsider).expect(
      200,
    );
    expect(ficha.body).toMatchObject({
      organizer: { username },
      backing: {
        id,
        name: body.name,
        followerCount: 0,
        eventCount: 1,
        following: false,
      },
    });
    expect(JSON.stringify(ficha.body)).not.toContain(body.contact);
    const follow = `${events}/${eventId}/organizer-follow`;
    await api('put', follow, outsider).expect(200);
    await api('put', follow, outsider).expect(200);
    const after = await api('get', `${events}/${eventId}`, outsider).expect(
      200,
    );
    expect(after.body).toMatchObject({
      interestCount: 0,
      backing: { followerCount: 1, following: true },
    });
    const filtered = await api(
      'get',
      `${events}?followed=true`,
      outsider,
    ).expect(200);
    expect(filtered.body.items).toEqual([
      expect.objectContaining({ eventId, backing: { id, name: body.name } }),
    ]);
    await api('delete', follow, outsider).expect(200);
    expect(
      (await api('get', `${events}?followed=true`, outsider).expect(200)).body
        .items,
    ).toEqual([]);
    await api('put', follow, outsider).expect(200);
    await api('post', `${staff}/${id}/revoke`, admin)
      .send({ reason: 'Incumplimiento' })
      .expect(201);
    const revoked = await api('get', `${events}/${eventId}`, outsider).expect(
      200,
    );
    expect(revoked.body).toMatchObject({ organizer: { username } });
    expect(revoked.body).not.toHaveProperty('backing');
    expect(
      (await api('get', `${events}?followed=true`, outsider).expect(200)).body
        .items,
    ).toEqual([]);
  });
});
