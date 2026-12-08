import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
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

const url = process.env.MIGRATION_TEST_DATABASE_URL ?? process.env.DATABASE_URL;
const migration = '20261208000000_mochila_subject_follows';
const schema = uniqueSchemaName('mochila_follows');
const owner = '10000000-0000-4000-8000-000000000001';
const other = '10000000-0000-4000-8000-000000000002';
const subject = '30000000-0000-4000-8000-000000000001';
const faculty = '00000000-0000-4000-8000-00000000f001';

describe.skipIf(!url)(
  'private subject-follow migration (PostgreSQL 18)',
  () => {
    const client = new Client({ connectionString: url });
    let before: unknown[];
    const snapshot = async () =>
      (
        await client.query<{ row: unknown }>(
          `SELECT to_jsonb(u) AS row FROM users u ORDER BY id`,
        )
      ).rows.map(({ row }) => row);

    beforeAll(async () => {
      await client.connect();
      const version = await client.query<{ server_version_num: string }>(
        'SHOW server_version_num',
      );
      expect(Number(version.rows[0].server_version_num)).toBeGreaterThanOrEqual(
        180000,
      );
      expect(Number(version.rows[0].server_version_num)).toBeLessThan(190000);
      await client.query('BEGIN');
      await applyMigrationsBefore(client, schema, migration);
      await client.query(
        `INSERT INTO users (id,username,email,password_hash,updated_at) VALUES ($1,'follow_owner','follow-owner@test.invalid','x',CURRENT_TIMESTAMP),($2,'follow_other','follow-other@test.invalid','x',CURRENT_TIMESTAMP)`,
        [owner, other],
      );
      await client.query(
        `INSERT INTO subjects (id,faculty_id,code,name,updated_at) VALUES ($1,$2,'FOLLOW-MIGRATION','Álgebra',CURRENT_TIMESTAMP)`,
        [subject, faculty],
      );
      before = await snapshot();
    });
    beforeEach(async () => {
      await client.query('SAVEPOINT test_case');
      await applyMigration(client, schema, migration);
    });
    afterEach(async () => {
      await client.query('ROLLBACK TO SAVEPOINT test_case');
    });
    afterAll(async () => {
      await client.query('ROLLBACK');
      await client.end();
    });

    it('supports up/down/up without changing existing users or subjects', async () => {
      await client.query(
        'INSERT INTO subject_follows (user_id,subject_id) VALUES ($1,$2)',
        [owner, subject],
      );
      const duplicate = await client.query(
        'INSERT INTO subject_follows (user_id,subject_id) VALUES ($1,$2) ON CONFLICT (user_id,subject_id) DO NOTHING',
        [owner, subject],
      );
      expect(duplicate.rowCount).toBe(0);
      await client.query(
        await readFile(
          resolve('prisma/migrations', migration, 'rollback.sql'),
          'utf8',
        ),
      );
      expect(
        (
          await client.query<{ name: string | null }>(
            `SELECT to_regclass('subject_follows') AS name`,
          )
        ).rows[0].name,
      ).toBeNull();
      expect(await snapshot()).toEqual(before);
      expect(
        (await client.query('SELECT id FROM subjects WHERE id=$1', [subject]))
          .rowCount,
      ).toBe(1);
      await applyMigration(client, schema, migration);
      expect(
        (await client.query('SELECT * FROM subject_follows')).rowCount,
      ).toBe(0);
      const indexes = await client.query<{ indexname: string }>(
        'SELECT indexname FROM pg_indexes WHERE schemaname=$1 AND tablename=$2',
        [schema, 'subject_follows'],
      );
      expect(indexes.rows.map(({ indexname }) => indexname)).toEqual(
        expect.arrayContaining([
          'subject_follows_pkey',
          'subject_follows_user_id_followed_at_idx',
          'subject_follows_subject_id_idx',
        ]),
      );
    });

    it('cascades only the deleted account or subject’s private relations', async () => {
      await client.query(
        'INSERT INTO subject_follows (user_id,subject_id) VALUES ($1,$3),($2,$3)',
        [owner, other, subject],
      );
      await client.query('DELETE FROM users WHERE id=$1', [owner]);
      expect(
        (
          await client.query<{ user_id: string }>(
            'SELECT user_id FROM subject_follows',
          )
        ).rows,
      ).toEqual([{ user_id: other }]);
      await client.query('DELETE FROM subjects WHERE id=$1', [subject]);
      expect(
        (await client.query('SELECT * FROM subject_follows')).rowCount,
      ).toBe(0);
      expect(
        (await client.query('SELECT id FROM users WHERE id=$1', [other]))
          .rowCount,
      ).toBe(1);
    });
  },
);
