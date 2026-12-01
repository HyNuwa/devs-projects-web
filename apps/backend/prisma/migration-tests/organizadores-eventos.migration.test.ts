import { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  applyMigration,
  applyMigrationsBefore,
  uniqueSchemaName,
} from './support/apply-migrations';

const databaseUrl =
  process.env.MIGRATION_TEST_DATABASE_URL ?? process.env.DATABASE_URL;
const migration = '20261202000000_organizadores_eventos';
const author = '10000000-0000-4000-8000-000000000001';
const member = '10000000-0000-4000-8000-000000000002';
const faculty = '00000000-0000-4000-8000-00000000f001';
const event = '80000000-0000-4000-8000-000000000001';
const organizer = '90000000-0000-4000-8000-000000000001';

describe.skipIf(!databaseUrl)(`migration ${migration}`, () => {
  const client = new Client({ connectionString: databaseUrl });
  const schema = uniqueSchemaName('organizadores_eventos');

  beforeAll(async () => {
    await client.connect();
    await client.query('BEGIN');
    await applyMigrationsBefore(client, schema, migration);
    await client.query(
      `INSERT INTO "users" ("id", "username", "email", "password_hash", "updated_at")
       VALUES ($1, 'autor', 'a@example.com', 'x', CURRENT_TIMESTAMP),
              ($2, 'miembro', 'm@example.com', 'x', CURRENT_TIMESTAMP)`,
      [author, member],
    );
    await client.query(
      `INSERT INTO "events" ("id", "author_id", "faculty_id", "title", "description",
         "category", "audience", "modality", "place", "normalized_title", "updated_at")
       VALUES ($1, $2, $3, 'Taller', 'Un taller de programación.',
         'WORKSHOP', 'FACULTY', 'IN_PERSON', 'Aula 15', 'taller', CURRENT_TIMESTAMP)`,
      [event, author, faculty],
    );
    await applyMigration(client, schema, migration);
  });

  afterAll(async () => {
    await client.query('ROLLBACK');
    await client.end();
  });

  it('keeps existing eventos signed and without backing', async () => {
    const { rows } = await client.query(
      'SELECT author_id, organization_id, status FROM events WHERE id = $1',
      [event],
    );
    expect(rows).toEqual([
      { author_id: author, organization_id: null, status: 'PUBLISHED' },
    ]);
  });

  it('defaults to pending and deduplicates memberships and follows independently', async () => {
    const { rows } = await client.query(
      `INSERT INTO organizations (id, name, faculty_id, responsible_id, contact, updated_at)
       VALUES ($1, 'Club de Programación', $2, $3, 'club@example.com', CURRENT_TIMESTAMP)
       RETURNING status`,
      [organizer, faculty, author],
    );
    expect(rows).toEqual([{ status: 'PENDING' }]);
    for (const table of ['organization_members', 'organization_follows']) {
      const { rowCount } = await client.query(
        `INSERT INTO ${table} (organization_id, user_id)
         VALUES ($1, $2), ($1, $2) ON CONFLICT DO NOTHING`,
        [organizer, member],
      );
      expect(rowCount).toBe(1);
    }
  });

  it('adds organizer audit and points schema alongside the Anfitrión catalog row', async () => {
    const { rows } = await client.query(
      `SELECT enumlabel FROM pg_enum WHERE enumtypid IN
         ('"PointReason"'::regtype, '"ModerationEventAction"'::regtype)
       AND (enumlabel::text LIKE 'EVENT_%' OR enumlabel::text LIKE 'ORGANIZATION_%')`,
    );
    expect(rows.map(({ enumlabel }) => enumlabel).sort()).toEqual([
      'EVENT_POPULAR',
      'EVENT_PUBLISHED',
      'ORGANIZATION_APPROVED',
      'ORGANIZATION_MEMBER_REMOVED',
      'ORGANIZATION_REJECTED',
      'ORGANIZATION_REVOKED',
    ]);
    expect(
      (await client.query("SELECT name FROM badges WHERE slug = 'anfitrion'"))
        .rows,
    ).toEqual([{ name: 'Anfitrión' }]);
  });
});
