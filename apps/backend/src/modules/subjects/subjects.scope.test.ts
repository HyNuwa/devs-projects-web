import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { SubjectsController } from './subjects.controller';
import { ActiveAccountGuard } from '../moderation/active-account.guard';
import { RateLimitGuard } from '../rate-limit/rate-limit.guard';
import { SubjectsService } from './subjects.service';
import type { PrismaService } from '../../prisma/prisma.service';
import type { ContributionPoints } from '../ranking/contribution-points';
import type { ConfigService } from '@nestjs/config';
import type { PublicationPolicy } from '../moderation/publication-policy.service';

describe('public subject scope', () => {
  const findMany = vi.fn().mockResolvedValue([]);
  const service = new SubjectsService(
    { subject: { findMany } } as unknown as PrismaService,
    {} as ContributionPoints,
    {} as ConfigService,
    {} as PublicationPolicy,
  );
  it('keeps the unscoped response contract and ordering', async () => {
    await service.findAll();
    expect(findMany).toHaveBeenLastCalledWith({
      select: { id: true, code: true, name: true, description: true },
      orderBy: { name: 'asc' },
    });
  });
  it('filters subjects by a real faculty, including subjects outside a published plan', async () => {
    await service.findAll('faculty-id');
    expect(findMany).toHaveBeenLastCalledWith({
      where: { facultyId: 'faculty-id' },
      select: { id: true, code: true, name: true, description: true },
      orderBy: { name: 'asc' },
    });
  });
});

describe('public subject scope HTTP contract', () => {
  let app: INestApplication;
  const findAll = vi
    .fn()
    .mockResolvedValue([
      { id: 'subject', code: '01', name: 'Subject', description: null },
    ]);
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [SubjectsController],
      providers: [{ provide: SubjectsService, useValue: { findAll } }],
    })
      .overrideGuard(ActiveAccountGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RateLimitGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
  });
  it('preserves the public unscoped list', async () => {
    const response = await request(app.getHttpServer())
      .get('/subjects')
      .expect(200);
    expect(response.body).toEqual([
      { id: 'subject', code: '01', name: 'Subject', description: null },
    ]);
    expect(findAll).toHaveBeenLastCalledWith(undefined);
  });
  it('passes the optional UUID faculty scope', async () => {
    const id = '10000000-0000-4000-8000-000000000001';
    await request(app.getHttpServer())
      .get('/subjects')
      .query({ facultyId: id })
      .expect(200);
    expect(findAll).toHaveBeenLastCalledWith(id);
  });
  it('rejects malformed faculty IDs without querying subjects', async () => {
    findAll.mockClear();
    await request(app.getHttpServer())
      .get('/subjects')
      .query({ facultyId: 'invalid' })
      .expect(400);
    expect(findAll).not.toHaveBeenCalled();
  });
});
