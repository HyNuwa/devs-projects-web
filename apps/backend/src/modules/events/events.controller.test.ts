import 'reflect-metadata';
import { type ExecutionContext, HttpException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import type { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RateLimitGuard } from '../rate-limit/rate-limit.guard';
import { RateLimitPolicies } from '../rate-limit/rate-limit.policies';
import { RateLimiterService } from '../rate-limit/rate-limiter.service';
import { EventsController } from './events.controller';

const LIMIT = 2;

const config = {
  get: (name: string, fallback?: unknown) =>
    name === 'COMMUNITY_WRITE_RATE_LIMIT' ? LIMIT : fallback,
} as unknown as ConfigService;

type Handler = 'create' | 'update' | 'mark';

/**
 * Publishing and editing an evento decode up to three flyers each, so they
 * carry the community-write limit (openspec security/rate-limiting).
 */
describe('EventsController rate limits', () => {
  let guard: RateLimitGuard;
  let setHeader: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    const limiter = new RateLimiterService(null);
    await limiter.onModuleInit();
    guard = new RateLimitGuard(
      new Reflector(),
      limiter,
      new RateLimitPolicies(config),
    );
    setHeader = vi.fn();
  });

  const attempt = (handler: Handler, userId = 'author') =>
    guard.canActivate({
      getHandler: () => EventsController.prototype[handler],
      getClass: () => EventsController,
      switchToHttp: () => ({
        getRequest: () => ({ ip: '1.2.3.4', user: { id: userId } }),
        getResponse: () => ({ setHeader }),
      }),
    } as unknown as ExecutionContext);

  const guardsOf = (handler: Handler): unknown[] =>
    Reflect.getMetadata(GUARDS_METADATA, EventsController.prototype[handler]) ??
    [];

  async function expectLimited(handler: Handler) {
    expect(guardsOf(handler)).toContain(RateLimitGuard);
    for (let i = 0; i < LIMIT; i++) {
      await expect(attempt(handler)).resolves.toBe(true);
    }
    const error = await attempt(handler).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getStatus()).toBe(429);
    expect((error as HttpException).getResponse()).toMatchObject({
      code: 'TOO_MANY_REQUESTS',
    });
    expect(setHeader).toHaveBeenCalledWith('Retry-After', expect.any(String));
  }

  it('limits POST /events per account', async () => {
    await expectLimited('create');
    await expect(attempt('create', 'someone-else')).resolves.toBe(true);
  });

  it('limits PATCH /events/:id per account, apart from publishing', async () => {
    await expectLimited('update');
    await expect(attempt('create')).resolves.toBe(true);
  });

  it('does not limit Me interesa', async () => {
    expect(guardsOf('mark')).not.toContain(RateLimitGuard);
    for (let i = 0; i <= LIMIT; i++) {
      await expect(attempt('mark')).resolves.toBe(true);
    }
  });
});
