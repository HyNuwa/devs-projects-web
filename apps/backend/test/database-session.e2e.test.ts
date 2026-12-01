import { Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Client, Connection, type Pool } from 'pg';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { normalizeEventTitle } from '../src/modules/events/event-rules';
import { FI_UNJU_FACULTY_ID } from '../src/modules/institutions/institutions.constants';
import { utcPool } from '../src/prisma/database-session';
import { PrismaService } from '../src/prisma/prisma.service';
import { createUser } from './support/e2e-app';
import { e2eDatabaseUrl } from './support/e2e-database';

const STARTS_AT = new Date('2026-12-01T18:00:00.000Z');

/** The e2e database URL asking for a non-UTC session through `options`. */
function urlWithZoneOption() {
  const url = new URL(e2eDatabaseUrl());
  url.searchParams.set('options', '-c TimeZone=America/Argentina/Jujuy');
  return url.toString();
}

/**
 * A `DATABASE_URL` can carry its own `options` startup parameter, which pg lets
 * win over the config object, so the session still has to end up in UTC.
 */
describe('database session with a time zone in the URL (e2e)', () => {
  const originalUrl = process.env.DATABASE_URL;
  let prisma: PrismaService;

  beforeAll(async () => {
    process.env.DATABASE_URL = urlWithZoneOption();
    prisma = new PrismaService();
    await prisma.onModuleInit();
  });

  afterAll(async () => {
    await prisma?.onModuleDestroy();
    process.env.DATABASE_URL = originalUrl;
  });

  it('runs every pooled session in UTC, across several connections', async () => {
    const rows = await Promise.all(
      Array.from({ length: 4 }, () =>
        prisma.$queryRaw<{ zone: string; pid: number }[]>`
          SELECT current_setting('TimeZone') AS zone, pg_backend_pid() AS pid
          FROM pg_sleep(0.2)
        `.then(([row]) => row),
      ),
    );
    expect(new Set(rows.map((row) => row.pid)).size).toBeGreaterThan(1);
    expect(rows.map((row) => row.zone)).toEqual(Array(4).fill('UTC'));

    for (let i = 0; i < 3; i++) {
      const [row] = await prisma.$queryRaw<
        { TimeZone: string }[]
      >`SHOW TimeZone`;
      expect(row.TimeZone).toBe('UTC');
    }
  });

  it('stores a timestamptz written by Prisma as the exact instant', async () => {
    const author = await createUser(prisma);
    const title = `Evento sesión ${randomUUID().slice(0, 8)}`;
    const event = await prisma.event.create({
      data: {
        authorId: author.id,
        facultyId: FI_UNJU_FACULTY_ID,
        title,
        normalizedTitle: normalizeEventTitle(title),
        description: 'Una descripción de evento con el largo que pide el DTO.',
        category: 'TALK',
        audience: 'UNIVERSITY',
        modality: 'IN_PERSON',
        place: 'Aula 15',
        deletedAt: new Date(),
        dates: { create: [{ startsAt: STARTS_AT }] },
      },
      select: { dates: { select: { id: true } } },
    });

    const [row] = await prisma.$queryRaw<{ epoch: number }[]>`
      SELECT extract(epoch FROM starts_at)::float8 AS epoch
      FROM event_dates WHERE id = ${event.dates[0].id}::uuid
    `;
    expect(row.epoch).toBe(STARTS_AT.getTime() / 1000);
  });
});

/**
 * When a new connection cannot be put in UTC, no statement may run on it in
 * another zone: the checkout fails and the failure is logged.
 */
describe('database session that cannot be put in UTC (e2e)', () => {
  const probe = `session_probe_${randomUUID().slice(0, 8)}`;
  const plain = new Client({ connectionString: e2eDatabaseUrl() });
  let pool: Pool | undefined;

  beforeAll(async () => {
    await plain.connect();
    await plain.query(`CREATE TABLE ${probe} (zone text NOT NULL)`);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await pool?.end();
    pool = undefined;
  });

  afterAll(async () => {
    await plain.query(`DROP TABLE IF EXISTS ${probe}`);
    await plain.end();
  });

  /** Waits until the server has closed every pooled session of this probe. */
  async function untilTheProbeSessionsAreGone() {
    for (let tries = 0; tries < 100; tries++) {
      const { rows } = await plain.query<{ open: number }>(
        `SELECT count(*)::int AS open FROM pg_stat_activity
         WHERE application_name = $1`,
        [probe],
      );
      if (rows[0].open === 0) return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error(`the sessions of ${probe} never closed`);
  }

  /** Makes the server reject the UTC statement, leaving every other query alone. */
  function failTheUtcStatement() {
    const query = Reflect.get(Client.prototype, 'query') as (
      ...args: unknown[]
    ) => unknown;
    vi.spyOn(Client.prototype, 'query').mockImplementation(function (
      this: Client,
      ...args: unknown[]
    ) {
      if (args[0] === "SET TIME ZONE 'UTC'") {
        args[0] = "SET TIME ZONE 'No/Such_Zone'";
      }
      return query.apply(this, args) as never;
    });
  }

  /**
   * Delivers an error response in the same read as the ready-for-query after
   * it, as a pooler or a busy network may. The server itself flushes the error
   * on its own, so without this the two always arrive apart.
   */
  function deliverErrorsWithTheirReadyForQuery() {
    const connection = Connection.prototype as unknown as {
      attachListeners: (this: unknown, stream: unknown) => void;
    };
    const attach = connection.attachListeners;
    vi.spyOn(connection, 'attachListeners').mockImplementation(function (
      this: unknown,
      stream: NodeJS.ReadableStream,
    ) {
      const coalescing = {
        on(event: string, listener: (chunk: Buffer) => void) {
          if (event !== 'data') return stream.on(event, listener);
          let held: Buffer | null = null;
          return stream.on('data', (chunk: Buffer) => {
            const read: Buffer = held ? Buffer.concat([held, chunk]) : chunk;
            held = null;
            if (lastMessageType(read) === 'E') held = read;
            else listener(read);
          });
        },
      };
      attach.call(this, coalescing);
    });
  }

  /** The type of the last whole backend message in `read`, if it ends on one. */
  function lastMessageType(read: Buffer) {
    let offset = 0;
    let type: string | null = null;
    while (offset + 5 <= read.length) {
      type = String.fromCharCode(read[offset]);
      offset += 1 + read.readUInt32BE(offset + 1);
    }
    return offset === read.length ? type : null;
  }

  it.each([
    ['as the server sends them', () => undefined],
    [
      'with the error and the ready-for-query in one read',
      deliverErrorsWithTheirReadyForQuery,
    ],
  ])(
    'refuses the statement, runs nothing and logs why, with messages %s',
    async (_case, deliver) => {
      const logged = vi
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      deliver();
      failTheUtcStatement();
      const url = new URL(urlWithZoneOption());
      url.searchParams.set('application_name', probe);
      pool = utcPool(url.toString());

      const outcome = await pool
        .query(
          `INSERT INTO ${probe} (zone) VALUES (current_setting('TimeZone'))`,
        )
        .then(
          () => 'ran',
          (error: Error) => error.message,
        );

      await untilTheProbeSessionsAreGone();
      const { rows } = await plain.query(`SELECT zone FROM ${probe}`);
      expect(rows).toEqual([]);
      expect(outcome).toMatch(/TimeZone/);
      expect(logged).toHaveBeenCalledTimes(1);
      expect(logged.mock.contexts[0]).toMatchObject({
        context: 'DatabaseSession',
      });
      const message = JSON.stringify(logged.mock.calls[0]);
      expect(message).toContain('UTC');
      expect(message).not.toContain(new URL(e2eDatabaseUrl()).password);
    },
  );
});
