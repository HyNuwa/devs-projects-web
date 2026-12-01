import { HttpException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { Prisma } from '../../generated/prisma';
import type { ModelOutput } from './plan-model';
import {
  PlanReadingService,
  startOfArgentinaDay,
} from './plan-reading.service';

describe('startOfArgentinaDay', () => {
  it('starts the day at 03:00 UTC', () => {
    expect(
      startOfArgentinaDay(new Date('2026-10-15T03:00:00Z')).toISOString(),
    ).toBe('2026-10-15T03:00:00.000Z');
    expect(
      startOfArgentinaDay(new Date('2026-10-15T23:59:00Z')).toISOString(),
    ).toBe('2026-10-15T03:00:00.000Z');
  });

  it('keeps the previous day before 03:00 UTC', () => {
    expect(
      startOfArgentinaDay(new Date('2026-10-15T02:59:59Z')).toISOString(),
    ).toBe('2026-10-14T03:00:00.000Z');
    expect(
      startOfArgentinaDay(new Date('2027-01-01T01:00:00Z')).toISOString(),
    ).toBe('2026-12-31T03:00:00.000Z');
  });
});

describe('PlanReadingService', () => {
  const planUrl = 'https://exactas.unsa.edu.ar/lf.pdf';
  const reader = (output: ModelOutput) => {
    const tx = {
      $executeRaw: vi.fn(),
      moderationEvent: {
        count: vi.fn().mockResolvedValue(0),
        create: vi.fn(),
        findUnique: vi.fn().mockResolvedValue(null),
      },
      planReadingReservation: {
        count: vi.fn().mockResolvedValue(0),
        create: vi
          .fn()
          .mockResolvedValue({ id: 'lease', createdAt: new Date() }),
        deleteMany: vi.fn(),
      },
    };
    const transaction = vi.fn(async (run: (client: typeof tx) => unknown) =>
      run(tx),
    );
    const prisma = {
      career: {
        findUnique: vi.fn().mockResolvedValue({
          name: 'Licenciatura en Física',
          status: 'DRAFT',
          planUrl,
          faculty: { name: 'Exactas', university: { name: 'UNSa' } },
        }),
      },
      $transaction: transaction,
    };
    const fetcher = {
      fetch: vi.fn().mockResolvedValue({
        url: planUrl,
        kind: 'pdf',
        body: Buffer.from('%PDF-1.7'),
      }),
    };
    const model = { name: 'fake', extract: vi.fn().mockResolvedValue(output) };
    const service = new PlanReadingService(prisma as never, fetcher, model, {
      daily: 100,
    });
    return {
      service,
      tx,
      transaction,
      extract: model.extract,
      record: tx.moderationEvent.create,
    };
  };

  const successfulOutput: ModelOutput = {
    materias: [
      {
        year: 1,
        cuatrimestre: '1',
        optativa: false,
        nombre: 'Física',
        creditos: null,
      },
    ],
    notices: [],
    planLinkIndex: null,
  };
  const closedConnection = () =>
    new Prisma.PrismaClientKnownRequestError(
      'Server has closed the connection',
      {
        code: 'P1017',
        clientVersion: 'test',
      },
    );

  it('retries transient history finalization without calling the model again', async () => {
    const { service, record, extract } = reader(successfulOutput);
    record.mockRejectedValueOnce(closedConnection());

    await expect(service.read('u-admin', 'c-lf')).resolves.toMatchObject({
      text: '1;1;Física',
    });
    expect(extract).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledTimes(2);
    expect(record).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          id: 'lease',
          action: 'CATALOG_PLAN_READ',
        }),
      }),
    );
  });

  it('does not duplicate the audit event when the commit acknowledgement is lost', async () => {
    const { service, record, tx, transaction, extract } =
      reader(successfulOutput);
    transaction
      .mockImplementationOnce(async (run) => run(tx))
      .mockImplementationOnce(async (run) => {
        await run(tx);
        tx.moderationEvent.findUnique.mockResolvedValue({ id: 'lease' });
        throw closedConnection();
      });

    await expect(service.read('u-admin', 'c-lf')).resolves.toMatchObject({
      text: '1;1;Física',
    });
    expect(extract).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledTimes(1);
  });

  it('ends as PLAN_NOT_FOUND when no materia survives validation', async () => {
    const { service, record } = reader({
      materias: Array.from({ length: 30 }, (_, i) => ({
        year: null,
        cuatrimestre: null,
        optativa: false,
        nombre: `Materia ${i}`,
        creditos: null,
      })),
      notices: [],
      planLinkIndex: null,
    });

    const error: unknown = await service.read('u-admin', 'c-lf').then(
      () => null,
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getStatus()).toBe(422);
    expect((error as HttpException).getResponse()).toMatchObject({
      code: 'PLAN_NOT_FOUND',
    });
    expect(record).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorId: 'u-admin',
        action: 'CATALOG_PLAN_READ',
        metadata: expect.objectContaining({
          after: expect.objectContaining({
            lines: 0,
            notices: 0,
            error: 'PLAN_NOT_FOUND',
          }),
        }),
      }),
    });
  });
});
