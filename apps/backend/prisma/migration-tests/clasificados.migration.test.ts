import { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  applyMigration,
  applyMigrationsBefore,
  uniqueSchemaName,
} from './support/apply-migrations';

const databaseUrl =
  process.env.MIGRATION_TEST_DATABASE_URL ?? process.env.DATABASE_URL;
const migration = '20261203000000_clasificados';
const author = '10000000-0000-4000-8000-000000000001';
const faculty = '00000000-0000-4000-8000-00000000f001';
const notice = '80000000-0000-4000-8000-000000000001';

describe.skipIf(!databaseUrl)(`migration ${migration}`, () => {
  const client = new Client({ connectionString: databaseUrl });
  const schema = uniqueSchemaName('clasificados');

  beforeAll(async () => {
    await client.connect();
    await client.query('BEGIN');
    await applyMigrationsBefore(client, schema, migration);
    await client.query(
      `INSERT INTO users (id, username, email, password_hash, updated_at)
       VALUES ($1, 'autor', 'autor@example.com', 'x', CURRENT_TIMESTAMP)`,
      [author],
    );
    await applyMigration(client, schema, migration);
    await client.query('COMMIT');
    await client.query(`SET search_path TO "${schema}"`);
    await client.query(
      `INSERT INTO classified_notices
         (id, author_id, faculty_id, intent, title, description, normalized_title,
          normalized_description, contact_method, contact_value, expires_at, updated_at)
       VALUES ($1, $2, $3, 'SELL', 'Calculadora', 'Usada', 'calculadora', 'usada',
         'EMAIL', 'contact@example.com', CURRENT_TIMESTAMP + INTERVAL '30 days', CURRENT_TIMESTAMP)`,
      [notice, author, faculty],
    );
  });

  afterAll(async () => {
    await client.query('ROLLBACK');
    await client.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await client.end();
  });

  it('stores a notice and keeps photo positions and saves unique per notice', async () => {
    expect(
      (
        await client.query(
          'SELECT status, availability FROM classified_notices',
        )
      ).rows,
    ).toEqual([{ status: 'PUBLISHED', availability: 'ACTIVE' }]);
    const photos = await client.query(
      `INSERT INTO classified_photos (id, notice_id, position, storage_key)
       VALUES (gen_random_uuid(), $1, 0, 'photo-a'), (gen_random_uuid(), $1, 0, 'photo-b')
       ON CONFLICT DO NOTHING`,
      [notice],
    );
    const saves = await client.query(
      `INSERT INTO classified_saves (notice_id, user_id)
       VALUES ($1, $2), ($1, $2) ON CONFLICT DO NOTHING`,
      [notice, author],
    );
    expect(photos.rowCount).toBe(1);
    expect(saves.rowCount).toBe(1);
  });

  it('maps the notice to exactly one open case per kind and rejects inconsistent targets', async () => {
    const cases = await client.query(
      `INSERT INTO moderation_cases (id, kind, target_type, classified_id)
       VALUES (gen_random_uuid(), 'REPORTS', 'CLASSIFIED', $1),
              (gen_random_uuid(), 'REPORTS', 'CLASSIFIED', $1) ON CONFLICT DO NOTHING`,
      [notice],
    );
    expect(cases.rowCount).toBe(1);
    await expect(
      client.query(
        `INSERT INTO moderation_cases (id, kind, target_type, classified_id)
       VALUES (gen_random_uuid(), 'REPORTS', 'EVENT', $1)`,
        [notice],
      ),
    ).rejects.toMatchObject({ code: '23514' });
  });
});
