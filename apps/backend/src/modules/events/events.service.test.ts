import { HttpException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../../prisma/prisma.service';
import type { PublicationPolicy } from '../moderation/publication-policy.service';
import type { CreateEventDto } from './dto/create-event.dto';
import type { EventImageService } from './event-image.service';
import { EventsService } from './events.service';
import type { ContributionPoints } from '../ranking/contribution-points';

const NOW = new Date('2026-11-30T15:00:00.000Z');
const HOUR_MS = 3_600_000;
const STARTS_AT = '2026-12-07T20:30:00.000Z';

const dto = {
  title: 'Taller de Git',
  description: 'Un taller práctico para aprender ramas y merges con Git.',
  category: 'WORKSHOP',
  facultyId: 'faculty-fi',
  audience: 'UNIVERSITY',
  modality: 'IN_PERSON',
  place: 'Aula 15',
  dates: [{ startsAt: STARTS_AT }],
  confirmed: true,
} as unknown as CreateEventDto;

const flyer = {
  buffer: Buffer.from('flyer'),
  originalname: 'flyer.png',
  mimetype: 'image/png',
  size: 5,
} as Express.Multer.File;

type FindManyArgs = { where: Record<string, unknown> };

/**
 * A Prisma stand-in: `recent` answers the creation-limit query, `duplicates`
 * the duplicate query. It also serves as the transaction client.
 */
function fakePrisma({
  recent = [] as { createdAt: Date }[],
  duplicates = [] as { id: string; dates: { startsAt: Date }[] }[],
} = {}) {
  const client = {
    faculty: { findUnique: vi.fn(async () => ({ id: 'faculty-fi' })) },
    event: {
      findMany: vi.fn(async ({ where }: FindManyArgs) =>
        'createdAt' in where ? recent : duplicates,
      ),
      findFirst: vi.fn(async () => ({
        authorId: 'author',
        status: 'PUBLISHED',
        onlineUrl: null,
        registrationUrl: null,
        dates: [{ startsAt: new Date(STARTS_AT), endsAt: null }],
      })),
      findUniqueOrThrow: vi.fn(async () => ({ status: 'PUBLISHED' })),
      count: vi.fn(async () => 0),
      create: vi.fn(),
      update: vi.fn(),
    },
    $executeRaw: vi.fn(async () => 1),
    $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn(client),
    ),
  };
  return client;
}

/** Image service spies that run the persistence callback like the real one. */
function spiedImages(tx: unknown) {
  return {
    prepare: vi.fn(async () => []),
    saveWith: vi.fn(
      async (_images: unknown, persist: (tx: unknown) => Promise<unknown>) =>
        persist(tx),
    ),
    replace: vi.fn(
      async (
        _id: string,
        _files: unknown,
        persist?: (tx: unknown) => Promise<unknown>,
      ) => {
        await persist?.(tx);
        return [];
      },
    ),
  };
}

function service(prisma: ReturnType<typeof fakePrisma>) {
  const images = spiedImages(prisma);
  const policy = {
    priorReviewFor: vi.fn<PublicationPolicy['priorReviewFor']>(
      async () => null,
    ),
    openPriorReview: vi.fn(),
  };
  const points = { published: vi.fn(), withdrawn: vi.fn() };
  const events = new EventsService(
    prisma as unknown as PrismaService,
    images as unknown as EventImageService,
    policy as unknown as PublicationPolicy,
    points as unknown as ContributionPoints,
  );
  return { events, images, policy, points };
}

describe('EventsService publishes new events immediately', () => {
  it.each([
    ['new account', 'NEW_ACCOUNT', 0, undefined],
    ['unverified email', 'UNVERIFIED_EMAIL', 0, undefined],
    ['recent removal', 'RECENT_REMOVAL', 0, undefined],
    ['repeated event removals', null, 2, undefined],
    ['shortened link', null, 0, 'https://bit.ly/taller'],
  ] as const)(
    'publishes despite %s',
    async (_case, reason, removals, registrationUrl) => {
      const prisma = fakePrisma();
      const { events, policy, points } = service(prisma);
      policy.priorReviewFor.mockResolvedValue(reason);
      prisma.event.count.mockResolvedValue(removals);
      const created = { title: dto.title, status: 'PUBLISHED' };
      prisma.event.create.mockResolvedValue(created);

      await expect(
        events.create('author', { ...dto, registrationUrl }, [], NOW),
      ).resolves.toEqual({
        event: created,
        outcome: 'PUBLISHED',
        reason: null,
      });
      expect(prisma.event.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'PUBLISHED',
            reviewReason: null,
          }),
        }),
      );
      expect(policy.priorReviewFor).not.toHaveBeenCalled();
      expect(policy.openPriorReview).not.toHaveBeenCalled();
      expect(points.published).toHaveBeenCalledExactlyOnceWith(prisma, {
        type: 'EVENT',
        id: expect.any(String),
        authorId: 'author',
        isAnonymous: false,
      });
    },
  );
});

async function refusal(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(HttpException);
  const http = error as HttpException;
  return { status: http.getStatus(), body: http.getResponse() };
}

describe('EventsService checks before decoding flyers', () => {
  it('refuses a creation at the daily limit with 429 without decoding its flyers', async () => {
    const recent = Array.from({ length: 5 }, (_, i) => ({
      createdAt: new Date(NOW.getTime() - (i + 1) * HOUR_MS),
    }));
    const { events, images } = service(fakePrisma({ recent }));

    const refused = await refusal(
      events.create('author', dto, [flyer, flyer, flyer], NOW),
    );

    expect(refused).toEqual({
      status: 429,
      body: {
        code: 'EVENT_LIMIT',
        retryAt: '2026-12-01T10:00:00.000Z',
        message:
          'Llegaste al límite de 5 eventos por día. Podés volver a publicar desde el 01/12 a las 07:00.',
      },
    });
    expect(images.prepare).not.toHaveBeenCalled();
    expect(images.saveWith).not.toHaveBeenCalled();
  });

  it('refuses a duplicate creation with 409 without decoding its flyers', async () => {
    const duplicates = [
      { id: 'event-old', dates: [{ startsAt: new Date(STARTS_AT) }] },
    ];
    const { events, images } = service(fakePrisma({ duplicates }));

    const refused = await refusal(events.create('author', dto, [flyer], NOW));

    expect(refused).toEqual({
      status: 409,
      body: {
        code: 'DUPLICATE_EVENT',
        eventId: 'event-old',
        message: 'Ya publicaste este evento para esa fecha',
      },
    });
    expect(images.prepare).not.toHaveBeenCalled();
  });

  it('refuses an edit that makes a duplicate with 409 without decoding its flyers', async () => {
    const duplicates = [
      { id: 'event-old', dates: [{ startsAt: new Date(STARTS_AT) }] },
    ];
    const { events, images } = service(fakePrisma({ duplicates }));

    const refused = await refusal(
      events.update('author', 'event-edited', dto, [flyer], NOW),
    );

    expect(refused).toEqual({
      status: 409,
      body: {
        code: 'DUPLICATE_EVENT',
        eventId: 'event-old',
        message: 'Ya publicaste este evento para esa fecha',
      },
    });
    expect(images.replace).not.toHaveBeenCalled();
  });

  it('still decodes the flyers and re-checks under the lock when the pre-checks pass', async () => {
    const prisma = fakePrisma();
    const { events, images } = service(prisma);

    await events.create('author', dto, [flyer], NOW);

    expect(images.prepare).toHaveBeenCalledTimes(1);
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    // Once before decoding and once under the lock, for each check.
    expect(prisma.event.findMany).toHaveBeenCalledTimes(4);
  });
});
