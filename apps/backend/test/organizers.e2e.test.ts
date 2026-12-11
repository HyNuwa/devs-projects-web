import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { FI_UNJU_FACULTY_ID } from '../src/modules/institutions/institutions.constants';
import {
  jujuyMonth,
  monthKey,
  normalizeEventTitle,
} from '../src/modules/events/event-rules';
import { PointLedger } from '../src/modules/ranking/point-ledger';
import { rebuildPoints } from '../src/modules/ranking/rebuild-points';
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
  const events = '/api/v1/events';
  const eventPayload = () => ({
    title: `Taller ${randomUUID()}`,
    description: 'Un taller práctico para aprender programación.',
    category: 'WORKSHOP',
    facultyId: FI_UNJU_FACULTY_ID,
    audience: 'FACULTY',
    modality: 'IN_PERSON',
    place: 'Aula 15',
    dates: [
      { startsAt: new Date(Date.now() + 2 * 24 * 3_600_000).toISOString() },
    ],
    confirmed: true,
  });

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
    method: 'get' | 'post' | 'delete' | 'put' | 'patch',
    path: string,
    as: E2eUser,
  ) {
    return request(app.getHttpServer())
      [method](path)
      .set('Authorization', bearer(app, as));
  }

  it('does not award first-publication points on approval of a previously published edit', async () => {
    const author = await createUser(prisma);
    const payload = eventPayload();
    const ledger = app.get(PointLedger);
    for (let i = 0; i < 4; i++) {
      await prisma.$transaction((tx) =>
        ledger.award(tx, {
          userId: author.id,
          reason: 'EVENT_PUBLISHED',
          referenceId: randomUUID(),
          amount: 5,
        }),
      );
    }
    const published = await api('post', events, author)
      .send(payload)
      .expect(201);
    const eventId = published.body.event.id as string;
    await prisma.pointTransaction.updateMany({
      where: { userId: author.id },
      data: { createdAt: new Date('2020-01-01T05:00:00Z') },
    });
    const edit = await api('patch', `${events}/${eventId}`, author)
      .send({ ...payload, registrationUrl: 'https://bit.ly/taller' })
      .expect(200);
    expect(edit.body.outcome).toBe('PENDING_REVIEW');
    const review = await prisma.moderationCase.findFirstOrThrow({
      where: { eventId, status: 'OPEN' },
    });
    await api(
      'post',
      `/api/v1/moderation/cases/${review.id}/decision`,
      moderator,
    )
      .send({ decision: 'APPROVE' })
      .expect(201);
    expect(
      await prisma.pointTransaction.count({
        where: { referenceId: eventId, reason: 'EVENT_PUBLISHED' },
      }),
    ).toBe(0);
  });

  it('resets the publication cap at midnight in Jujuy, not UTC', async () => {
    const author = await createUser(prisma);
    const ledger = app.get(PointLedger);
    const award = (at: string) =>
      prisma.$transaction((tx) =>
        ledger.award(tx, {
          userId: author.id,
          reason: 'EVENT_PUBLISHED',
          referenceId: randomUUID(),
          amount: 5,
          replayAt: new Date(at),
        }),
      );
    for (let i = 0; i < 4; i++)
      expect(await award('2027-01-31T23:30:00Z')).toBe(true);
    expect(await award('2027-02-01T02:59:59.999Z')).toBe(false);
    expect(await award('2027-02-01T03:00:00Z')).toBe(true);
  });

  it('reinstates both earned movements on accepted appeal during a sanction and a full later month', async () => {
    const author = await createUser(prisma);
    const ledger = app.get(PointLedger);
    const published = await api('post', events, author)
      .send(eventPayload())
      .expect(201);
    const eventId = published.body.event.id as string;
    const original = await prisma.pointTransaction.findFirstOrThrow({
      where: { referenceId: eventId },
    });
    await prisma.pointTransaction.update({
      where: { id: original.id },
      data: { createdAt: new Date('2020-01-01T05:00:00Z') },
    });
    for (let i = 0; i < 4; i++) {
      expect(
        await prisma.$transaction((tx) =>
          ledger.award(tx, {
            userId: author.id,
            reason: 'EVENT_PUBLISHED',
            referenceId: randomUUID(),
            amount: 5,
          }),
        ),
      ).toBe(true);
    }
    await prisma.event.update({
      where: { id: eventId },
      data: { interestCount: 19 },
    });
    await api('put', `${events}/${eventId}/interest`, member).expect(200);
    const reporter = await createUser(prisma);
    await api('post', '/api/v1/reports', reporter)
      .send({
        targetType: 'EVENT',
        targetId: eventId,
        reason: 'DATOS_PERSONALES',
      })
      .expect(202);
    const caso = await prisma.moderationCase.findFirstOrThrow({
      where: { eventId, status: 'OPEN' },
    });
    const active = () =>
      prisma.pointTransaction.findMany({
        where: { referenceId: eventId, amount: { gt: 0 }, reversedBy: null },
        select: { reason: true },
      });
    const hasBadge = async () => {
      const { body: result } = await api(
        'get',
        '/api/v1/me/badges',
        author,
      ).expect(200);
      return (result as { earned: { slug: string }[] }).earned.some(
        ({ slug }) => slug === 'anfitrion',
      );
    };
    const both = [{ reason: 'EVENT_PUBLISHED' }, { reason: 'EVENT_POPULAR' }];
    expect(await active()).toEqual(expect.arrayContaining(both));
    expect(await hasBadge()).toBe(true);
    await prisma.event.update({
      where: { id: eventId },
      data: { status: 'HIDDEN', hiddenAt: new Date() },
    });
    expect(await hasBadge()).toBe(true);
    expect(await active()).toHaveLength(2);
    await api('post', `/api/v1/moderation/cases/${caso.id}/decision`, moderator)
      .send({
        decision: 'REMOVE',
        reason: 'Hay datos personales',
      })
      .expect(201);
    expect(await active()).toEqual([]);
    expect(await hasBadge()).toBe(false);
    const appeal = await api('post', '/api/v1/me/appeals', author)
      .send({
        kind: 'RETIRO',
        caseId: caso.id,
        explanation: 'El contacto corresponde a la facultad y es público.',
      })
      .expect(201);
    await prisma.user.update({
      where: { id: author.id },
      data: { mutedUntil: new Date(Date.now() + 3_600_000) },
    });
    await api(
      'post',
      `/api/v1/moderation/appeals/${appeal.body.id as string}/answer`,
      admin,
    )
      .send({
        accept: true,
        answer: 'Se retiró por error y corresponde restaurarlo.',
      })
      .expect(201);
    expect(await active()).toEqual(expect.arrayContaining(both));
    expect(await hasBadge()).toBe(true);
    const movements = () =>
      prisma.pointTransaction.findMany({
        where: { userId: author.id },
        orderBy: { id: 'asc' },
      });
    const before = await movements();
    await rebuildPoints(prisma, { userIds: [author.id], apply: true });
    expect(await movements()).toEqual(before);
  });

  it('does not publish for an organizer revoked while create is waiting on its row', async () => {
    const pending = await api('post', organizations, owner)
      .send(body)
      .expect(201);
    const id = pending.body.id as string;
    await api('post', `${staff}/${id}/approve`, admin)
      .send({ reason: 'Contacto confirmado' })
      .expect(201);
    const payload = { ...eventPayload(), organizationId: id };
    const observer = await prisma.$transaction(async (tx) => {
      const [blocker] = await tx.$queryRaw<
        { pid: number }[]
      >`SELECT pg_backend_pid() AS pid`;
      await tx.$queryRaw`SELECT id FROM organizations WHERE id = ${id}::uuid FOR UPDATE`;
      const publishing = api('post', events, owner)
        .send(payload)
        .then((result) => result);
      const deadline = Date.now() + 3000;
      while (true) {
        const [pendingLock] = await prisma.$queryRaw<{ waiting: boolean }[]>`
          SELECT EXISTS (
            SELECT 1 FROM pg_stat_activity
            WHERE ${blocker.pid}::int = ANY(pg_blocking_pids(pid))
          ) AS waiting`;
        if (pendingLock.waiting) break;
        if (Date.now() >= deadline)
          throw new Error('Create did not wait on the organization lock');
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      await tx.organization.update({
        where: { id },
        data: { status: 'REVOKED', reason: 'Verificación retirada' },
      });
      return { publishing };
    });
    expect((await observer.publishing).status).toBe(403);
    expect(await prisma.event.count({ where: { organizationId: id } })).toBe(0);
  });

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
    const { username } = await prisma.user.findUniqueOrThrow({
      where: { id: author.id },
      select: { username: true },
    });
    const publicSlugs = async () => {
      const { body: profile } = await request(app.getHttpServer())
        .get(`/api/v1/profiles/${username}`)
        .expect(200);
      return (profile as { badges: { slug: string }[] }).badges.map(
        ({ slug }) => slug,
      );
    };
    expect(await publicSlugs()).not.toContain('anfitrion');
    await Promise.all(
      interested
        .slice(19)
        .map((user) => api('put', interest, user).expect(200)),
    );
    expect(await publicSlugs()).toContain('anfitrion');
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
    expect(await publicSlugs()).not.toContain('anfitrion');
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
    const muted = await createUser(prisma, 'USER', {
      mutedUntil: new Date(Date.now() + 3_600_000),
    });
    await api('post', organizations, muted).send(body).expect(403);
    await api('post', organizations, owner)
      .send({ ...body, contact: 'n/a' })
      .expect(400);
    const pending = await api('post', organizations, owner)
      .send(body)
      .expect(201);
    const id = pending.body.id;
    expect(pending.body).toMatchObject({ status: 'PENDING' });
    await api('post', events, owner)
      .send({ ...eventPayload(), organizationId: id })
      .expect(403);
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
    const differentFaculty = randomUUID();
    expect(
      (
        await api(
          'get',
          `${staff}?facultyId=${differentFaculty}`,
          admin,
        ).expect(200)
      ).body,
    ).toEqual([]);
    expect(
      (
        await api(
          'get',
          `${staff}?facultyId=${differentFaculty}`,
          moderator,
        ).expect(200)
      ).body,
    ).toEqual([]);
    expect(
      (scoped.body as { id: string }[]).find((item) => item.id === id),
    ).not.toHaveProperty('reason');
    expect((await api('get', staff, admin).expect(200)).body).toContainEqual(
      expect.objectContaining({ id, reason: 'Contacto confirmado' }),
    );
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
    const rejected = await api('post', organizations, owner)
      .send({ ...body, contact: 'https://example.test/club' })
      .expect(201);
    const rejectedId = rejected.body.id as string;
    await api('post', `${staff}/${rejectedId}/reject`, admin)
      .send({ reason: 'No acreditó el contacto' })
      .expect(201);
    await api('post', events, owner)
      .send({ ...eventPayload(), organizationId: rejectedId })
      .expect(403);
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
    const priorTitle = 'Taller para revisar';
    const { id: priorId } = await prisma.event.create({
      data: {
        authorId: member.id,
        facultyId: payload.facultyId,
        title: priorTitle,
        normalizedTitle: normalizeEventTitle(priorTitle),
        description: payload.description,
        category: 'WORKSHOP',
        audience: 'FACULTY',
        modality: 'IN_PERSON',
        place: payload.place,
        organizationId: id,
        status: 'PENDING_REVIEW',
        reviewReason: 'URL_SHORTENER',
        registrationUrl: 'https://bit.ly/taller',
        dates: { create: [{ startsAt }] },
      },
    });
    const review = await prisma.moderationCase.create({
      data: {
        targetType: 'EVENT',
        targetAuthorId: member.id,
        eventId: priorId,
        kind: 'PRIOR_REVIEW',
      },
    });
    expect(
      (await api('get', `${events}/${priorId}`, member).expect(200)).body,
    ).toMatchObject({
      backing: { id },
      organizerFollowUnavailable: true,
    });
    await api('put', `${events}/${priorId}/organizer-follow`, member).expect(
      404,
    );
    const priorAward = () =>
      prisma.pointTransaction.count({
        where: { referenceId: priorId, reason: 'EVENT_PUBLISHED', amount: 5 },
      });
    expect(await priorAward()).toBe(0);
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
    const month = monthKey(jujuyMonth(new Date(startsAt)));
    const calendar = `${events}/month?month=${month}&followed=true`;
    await request(app.getHttpServer()).get(calendar).expect(401);
    expect(
      (await api('get', calendar, outsider).expect(200)).body,
    ).toMatchObject({
      days: [{ entries: [expect.objectContaining({ eventId })] }],
    });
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
    await api(
      'post',
      `/api/v1/moderation/cases/${review.id}/decision`,
      moderator,
    )
      .send({ decision: 'APPROVE' })
      .expect(201);
    expect(await priorAward()).toBe(1);
  });
});
