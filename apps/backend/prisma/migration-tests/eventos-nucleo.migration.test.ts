import { Client } from 'pg';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import {
  applyMigration,
  applyMigrationsBefore,
  uniqueSchemaName,
} from './support/apply-migrations';

const databaseUrl =
  process.env.MIGRATION_TEST_DATABASE_URL ?? process.env.DATABASE_URL;

const migration = '20261120000000_eventos_nucleo';
const schemaName = uniqueSchemaName('eventos_nucleo');

const author = '10000000-0000-4000-8000-000000000001';
const reporter = '10000000-0000-4000-8000-000000000002';
const faculty = '00000000-0000-4000-8000-00000000f001';
const subject = '30000000-0000-4000-8000-000000000001';
const material = '40000000-0000-4000-8000-000000000001';
const materialCase = '50000000-0000-4000-8000-000000000001';
const materialReport = '60000000-0000-4000-8000-000000000001';
const materialEvent = '70000000-0000-4000-8000-000000000001';
const warningEvent = '70000000-0000-4000-8000-000000000002';
const event = '80000000-0000-4000-8000-000000000001';

const moderationTables = [
  'moderation_cases',
  'reports',
  'moderation_events',
] as const;

async function sqlErrorCode(
  client: Client,
  sql: string,
  values: unknown[] = [],
) {
  await client.query('SAVEPOINT attempt');
  try {
    await client.query(sql, values);
    return undefined;
  } catch (error) {
    return (error as { code?: string }).code;
  } finally {
    await client.query('ROLLBACK TO SAVEPOINT attempt');
  }
}

async function snapshot(client: Client, table: string, without?: string) {
  const projection = without ? `to_jsonb(t) - '${without}'` : 'to_jsonb(t)';
  const { rows } = await client.query<{ row: unknown }>(
    `SELECT ${projection} AS "row" FROM "${table}" t ORDER BY t."id"`,
  );
  return rows.map((entry) => entry.row);
}

async function enumValues(client: Client, type: string) {
  const { rows } = await client.query<{ value: string }>(
    `SELECT unnest(enum_range(NULL::"${type}"))::text AS "value"`,
  );
  return rows.map((row) => row.value);
}

async function insertEvent(client: Client, id = event) {
  await client.query(
    `INSERT INTO "events" ("id", "author_id", "faculty_id", "title", "description",
       "category", "audience", "modality", "place", "normalized_title", "updated_at")
     VALUES ($1, $2, $3, 'Taller de Git', 'Un taller práctico de Git para principiantes.',
       'WORKSHOP', 'FACULTY', 'IN_PERSON', 'Aula 15', 'taller de git', CURRENT_TIMESTAMP)`,
    [id, author, faculty],
  );
}

describe.skipIf(!databaseUrl)(`migration ${migration}`, () => {
  const client = new Client({ connectionString: databaseUrl });
  const before: Record<string, unknown[]> = {};

  beforeAll(async () => {
    await client.connect();
    await client.query('BEGIN');
    await applyMigrationsBefore(client, schemaName, migration);
    await client.query(
      `INSERT INTO "users" ("id", "username", "email", "password_hash", "updated_at")
       VALUES ($1, 'autora', 'a@example.com', 'x', CURRENT_TIMESTAMP),
              ($2, 'reportero', 'r@example.com', 'x', CURRENT_TIMESTAMP)`,
      [author, reporter],
    );
    await client.query(
      `INSERT INTO "subjects" ("id", "faculty_id", "name", "updated_at")
       VALUES ($1, $2, 'Álgebra', CURRENT_TIMESTAMP)`,
      [subject, faculty],
    );
    await client.query(
      `INSERT INTO "materials" ("id", "title", "file_url", "file_type", "file_size",
         "author_id", "subject_id", "resource_type", "updated_at")
       VALUES ($1, 'Final', 'https://x', 'pdf', 10, $2, $3, 'FINAL', CURRENT_TIMESTAMP)`,
      [material, author, subject],
    );
    await client.query(
      `INSERT INTO "moderation_cases" ("id", "kind", "target_type", "material_id", "target_author_id")
       VALUES ($1, 'REPORTS', 'MATERIAL', $2, $3)`,
      [materialCase, material, author],
    );
    await client.query(
      `INSERT INTO "reports" ("id", "case_id", "reporter_id", "reason", "target_type", "material_id", "priority")
       VALUES ($1, $2, $3, 'OTRO', 'MATERIAL', $4, true)`,
      [materialReport, materialCase, reporter, material],
    );
    await client.query(
      `INSERT INTO "moderation_events" ("id", "actor_id", "action", "target_type", "material_id",
         "target_user_id", "case_id", "reason")
       VALUES ($1, $2, 'REPORT_FILED', 'MATERIAL', $3, $4, $5, 'Copia'),
              ($6, $2, 'WARNED', NULL, NULL, $4, NULL, 'Advertencia')`,
      [materialEvent, reporter, material, author, materialCase, warningEvent],
    );
    for (const table of moderationTables) {
      before[table] = await snapshot(client, table);
    }
    await applyMigration(client, schemaName, migration);
  });

  // Each test runs in its own savepoint, so one failure or change never leaks into the next.
  beforeEach(async () => {
    await client.query('SAVEPOINT test');
  });

  afterEach(async () => {
    await client.query('ROLLBACK TO SAVEPOINT test');
  });

  afterAll(async () => {
    await client.query('ROLLBACK').catch(() => undefined);
    await client.end();
  });

  it('keeps every value of existing casos, reportes and history rows', async () => {
    for (const table of moderationTables) {
      expect(await snapshot(client, table, 'event_id')).toEqual(before[table]);
      const { rows } = await client.query<{ empty: boolean }>(
        `SELECT bool_and("event_id" IS NULL) AS "empty" FROM "${table}"`,
      );
      expect(rows).toEqual([{ empty: true }]);
    }
  });

  it('adds the evento enums and EVENT as a moderation target', async () => {
    expect(await enumValues(client, 'EventCategory')).toEqual([
      'COMPETITION',
      'WORKSHOP',
      'TALK',
      'INSTITUTIONAL',
      'STUDENT_CENTER',
      'SPORTS_CULTURE',
      'GROUP_TUTORING',
    ]);
    expect(await enumValues(client, 'EventAudience')).toEqual([
      'FACULTY',
      'UNIVERSITY',
      'OPEN',
    ]);
    expect(await enumValues(client, 'EventModality')).toEqual([
      'IN_PERSON',
      'VIRTUAL',
      'HYBRID',
    ]);
    expect(await enumValues(client, 'ModerationTargetType')).toEqual([
      'MATERIAL',
      'COURSE_REVIEW',
      'EXAM_EXPERIENCE',
      'EVENT',
    ]);
  });

  it('creates the evento tables with their primary keys', async () => {
    const { rows } = await client.query<{ table: string; columns: string[] }>(
      `SELECT c.conrelid::regclass::text AS "table",
              array_agg(a.attname::text ORDER BY k.ordinality) AS "columns"
       FROM pg_constraint c
       CROSS JOIN LATERAL unnest(c.conkey) WITH ORDINALITY AS k(attnum, ordinality)
       JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum
       WHERE c.contype = 'p' AND c.connamespace = $1::regnamespace
         AND c.conrelid::regclass::text LIKE 'event%'
       GROUP BY c.conrelid
       ORDER BY 1`,
      [schemaName],
    );
    expect(rows).toEqual([
      { table: 'event_dates', columns: ['id'] },
      { table: 'event_images', columns: ['id'] },
      { table: 'event_interests', columns: ['event_id', 'user_id'] },
      { table: 'event_saves', columns: ['event_id', 'user_id'] },
      { table: 'events', columns: ['id'] },
    ]);
  });

  it('links eventos, their children and casos with the designed delete rules', async () => {
    const { rows } = await client.query(
      `SELECT c.conrelid::regclass::text AS "table", a.attname::text AS "column",
              c.confrelid::regclass::text AS "references", c.confdeltype::text AS "onDelete"
       FROM pg_constraint c
       JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
       WHERE c.contype = 'f' AND c.connamespace = $1::regnamespace
         AND (c.conrelid::regclass::text LIKE 'event%' OR a.attname = 'event_id')
       ORDER BY 1, 2`,
      [schemaName],
    );
    expect(rows).toEqual([
      {
        table: 'event_dates',
        column: 'event_id',
        references: 'events',
        onDelete: 'c',
      },
      {
        table: 'event_images',
        column: 'event_id',
        references: 'events',
        onDelete: 'c',
      },
      {
        table: 'event_interests',
        column: 'event_id',
        references: 'events',
        onDelete: 'c',
      },
      {
        table: 'event_interests',
        column: 'user_id',
        references: 'users',
        onDelete: 'c',
      },
      {
        table: 'event_saves',
        column: 'event_id',
        references: 'events',
        onDelete: 'c',
      },
      {
        table: 'event_saves',
        column: 'user_id',
        references: 'users',
        onDelete: 'c',
      },
      {
        table: 'events',
        column: 'author_id',
        references: 'users',
        onDelete: 'c',
      },
      {
        table: 'events',
        column: 'faculty_id',
        references: 'faculties',
        onDelete: 'r',
      },
      {
        table: 'moderation_cases',
        column: 'event_id',
        references: 'events',
        onDelete: 'c',
      },
      {
        table: 'reports',
        column: 'event_id',
        references: 'events',
        onDelete: 'c',
      },
    ]);
  });

  it('defaults an evento to PUBLISHED with no interest and keeps its rows consistent', async () => {
    await insertEvent(client);
    const { rows } = await client.query(
      `SELECT "status"::text, "interest_count", "is_free", "deleted_at" FROM "events"`,
    );
    expect(rows).toEqual([
      {
        status: 'PUBLISHED',
        interest_count: 0,
        is_free: false,
        deleted_at: null,
      },
    ]);

    const image = (position: number) =>
      sqlErrorCode(
        client,
        `INSERT INTO "event_images" ("id", "event_id", "position", "path")
         VALUES (gen_random_uuid(), $1, $2, '/uploads/events/x.webp')`,
        [event, position],
      );
    expect(await image(0)).toBeUndefined();
    expect(await image(3)).toBe('23514');
    await client.query(
      `INSERT INTO "event_images" ("id", "event_id", "position", "path")
       VALUES (gen_random_uuid(), $1, 0, '/uploads/events/a.webp')`,
      [event],
    );
    expect(await image(0)).toBe('23505');

    const interest = `INSERT INTO "event_interests" ("event_id", "user_id") VALUES ($1, $2)`;
    await client.query(interest, [event, reporter]);
    expect(await sqlErrorCode(client, interest, [event, reporter])).toBe(
      '23505',
    );

    expect(
      await sqlErrorCode(
        client,
        `INSERT INTO "event_dates" ("id", "event_id", "starts_at", "ends_at")
         VALUES (gen_random_uuid(), $1, '2026-12-01T20:00:00Z', '2026-12-01T19:00:00Z')`,
        [event],
      ),
    ).toBe('23514');
  });

  it('accepts exactly one target on casos and reportes, EVENT included', async () => {
    await insertEvent(client);
    const insertCase = (
      targetType: string,
      materialId: string | null,
      eventId: string | null,
    ) =>
      sqlErrorCode(
        client,
        `INSERT INTO "moderation_cases" ("id", "kind", "target_type", "material_id", "event_id")
         VALUES (gen_random_uuid(), 'REPORTS', $1::"ModerationTargetType", $2, $3)`,
        [targetType, materialId, eventId],
      );
    expect(await insertCase('EVENT', null, event)).toBeUndefined();
    expect(await insertCase('EVENT', null, null)).toBe('23514');
    expect(await insertCase('EVENT', material, null)).toBe('23514');
    expect(await insertCase('MATERIAL', null, event)).toBe('23514');
    expect(await insertCase('EVENT', material, event)).toBe('23514');

    const eventCase = '50000000-0000-4000-8000-000000000002';
    await client.query(
      `INSERT INTO "moderation_cases" ("id", "kind", "target_type", "event_id")
       VALUES ($1, 'REPORTS', 'EVENT', $2)`,
      [eventCase, event],
    );
    expect(await insertCase('EVENT', null, event)).toBe('23505');

    const insertReport = (
      targetType: string,
      materialId: string | null,
      eventId: string | null,
    ) =>
      sqlErrorCode(
        client,
        `INSERT INTO "reports" ("id", "case_id", "reporter_id", "reason", "target_type", "material_id", "event_id")
         VALUES (gen_random_uuid(), $1, $2, 'OTRO', $3::"ModerationTargetType", $4, $5)`,
        [eventCase, reporter, targetType, materialId, eventId],
      );
    expect(await insertReport('EVENT', null, null)).toBe('23514');
    expect(await insertReport('EVENT', material, null)).toBe('23514');
    expect(await insertReport('MATERIAL', null, event)).toBe('23514');
    expect(await insertReport('EVENT', material, event)).toBe('23514');
    expect(await insertReport('EVENT', null, event)).toBeUndefined();
    await client.query(
      `INSERT INTO "reports" ("id", "case_id", "reporter_id", "reason", "target_type", "event_id")
       VALUES (gen_random_uuid(), $1, $2, 'OTRO', 'EVENT', $3)`,
      [eventCase, reporter, event],
    );
    expect(await insertReport('EVENT', null, event)).toBe('23505');
  });

  it('ties a history event_id to target_type EVENT without a foreign key', async () => {
    const insertHistory = (
      targetType: string | null,
      materialId: string | null,
      eventId: string | null,
    ) =>
      sqlErrorCode(
        client,
        `INSERT INTO "moderation_events" ("id", "action", "target_type", "material_id", "event_id")
         VALUES (gen_random_uuid(), 'REPORT_FILED', $1::"ModerationTargetType", $2, $3)`,
        [targetType, materialId, eventId],
      );
    const missingEvent = '80000000-0000-4000-8000-0000000000ff';

    expect(await insertHistory('EVENT', null, missingEvent)).toBeUndefined();
    expect(await insertHistory('EVENT', null, null)).toBe('23514');
    expect(await insertHistory('MATERIAL', null, missingEvent)).toBe('23514');
    expect(await insertHistory(null, null, missingEvent)).toBe('23514');
    expect(await insertHistory('EVENT', material, missingEvent)).toBe('23514');
    expect(await insertHistory('MATERIAL', material, null)).toBeUndefined();
    expect(await insertHistory(null, null, null)).toBeUndefined();
  });

  it('cascades an evento delete to its rows, casos and reportes but keeps its history', async () => {
    await insertEvent(client);
    const eventCase = '50000000-0000-4000-8000-000000000003';
    await client.query(
      `INSERT INTO "event_dates" ("id", "event_id", "starts_at")
       VALUES (gen_random_uuid(), $1, '2026-12-01T20:00:00Z')`,
      [event],
    );
    await client.query(
      `INSERT INTO "event_images" ("id", "event_id", "position", "path")
       VALUES (gen_random_uuid(), $1, 0, '/x.webp')`,
      [event],
    );
    await client.query(
      `INSERT INTO "event_interests" ("event_id", "user_id") VALUES ($1, $2)`,
      [event, reporter],
    );
    await client.query(
      `INSERT INTO "event_saves" ("event_id", "user_id") VALUES ($1, $2)`,
      [event, reporter],
    );
    await client.query(
      `INSERT INTO "moderation_cases" ("id", "kind", "target_type", "event_id")
       VALUES ($1, 'REPORTS', 'EVENT', $2)`,
      [eventCase, event],
    );
    await client.query(
      `INSERT INTO "reports" ("id", "case_id", "reporter_id", "reason", "target_type", "event_id")
       VALUES (gen_random_uuid(), $1, $2, 'OTRO', 'EVENT', $3)`,
      [eventCase, reporter, event],
    );
    await client.query(
      `INSERT INTO "moderation_events" ("id", "action", "target_type", "event_id", "case_id")
       VALUES (gen_random_uuid(), 'REPORT_FILED', 'EVENT', $1, $2)`,
      [event, eventCase],
    );

    await client.query(`DELETE FROM "events" WHERE "id" = $1`, [event]);

    const { rows } = await client.query(
      `SELECT
         (SELECT count(*)::int FROM "event_dates") AS "dates",
         (SELECT count(*)::int FROM "event_images") AS "images",
         (SELECT count(*)::int FROM "event_interests") AS "interests",
         (SELECT count(*)::int FROM "event_saves") AS "saves",
         (SELECT count(*)::int FROM "moderation_cases" WHERE "event_id" IS NOT NULL) AS "cases",
         (SELECT count(*)::int FROM "reports" WHERE "event_id" IS NOT NULL) AS "reports",
         (SELECT count(*)::int FROM "moderation_events" WHERE "event_id" = $1) AS "history"`,
      [event],
    );
    expect(rows).toEqual([
      {
        dates: 0,
        images: 0,
        interests: 0,
        saves: 0,
        cases: 0,
        reports: 0,
        history: 1,
      },
    ]);
  });
});
