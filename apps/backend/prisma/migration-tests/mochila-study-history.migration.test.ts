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
const migration = '20261208010000_mochila_recent_study';
const schema = uniqueSchemaName('mochila_history');
const owner = '10000000-0000-4000-8000-000000000001';
const other = '10000000-0000-4000-8000-000000000002';
const subject = '30000000-0000-4000-8000-000000000001';
const material = '40000000-0000-4000-8000-000000000001';
const faculty = '00000000-0000-4000-8000-00000000f001';

describe.skipIf(!url)('private study-history migration (PostgreSQL 18)', () => {
  const client = new Client({ connectionString: url });
  let before: unknown;
  const snapshot = async () => ({
    users: (
      await client.query('SELECT to_jsonb(u) AS row FROM users u ORDER BY id')
    ).rows,
    materials: (
      await client.query(
        'SELECT to_jsonb(m) AS row FROM materials m ORDER BY id',
      )
    ).rows,
  });
  const insert = () =>
    client.query(
      'INSERT INTO material_study_history(user_id,material_id) VALUES ($1,$3),($2,$3)',
      [owner, other, material],
    );
  const count = async () =>
    (
      await client.query<{ count: string }>(
        'SELECT count(*) AS count FROM material_study_history',
      )
    ).rows[0].count;

  beforeAll(async () => {
    await client.connect();
    const version = Number(
      (
        await client.query<{ server_version_num: string }>(
          'SHOW server_version_num',
        )
      ).rows[0].server_version_num,
    );
    expect(version).toBeGreaterThanOrEqual(180000);
    expect(version).toBeLessThan(190000);
    await client.query('BEGIN');
    await applyMigrationsBefore(client, schema, migration);
    await client.query(
      `INSERT INTO users(id,username,email,password_hash,updated_at) VALUES ($1,'history_owner','history-owner@test.invalid','x',now()),($2,'history_other','history-other@test.invalid','x',now())`,
      [owner, other],
    );
    await client.query(
      `INSERT INTO subjects(id,faculty_id,code,name,updated_at) VALUES ($1,$2,'HISTORY-MIGRATION','Álgebra',now())`,
      [subject, faculty],
    );
    await client.query(
      `INSERT INTO materials(id,title,author_id,subject_id,file_url,file_type,file_size,resource_type,updated_at) VALUES ($1,'Existing study resource',$2,$3,'/history.pdf','pdf',10,'APUNTE',now())`,
      [material, other, subject],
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

  it('supports up/down/up, distinct keys and indexes without modifying prior user or material rows', async () => {
    await insert();
    const duplicate = await client.query(
      'INSERT INTO material_study_history(user_id,material_id) VALUES ($1,$2) ON CONFLICT(user_id,material_id) DO NOTHING',
      [owner, material],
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
        await client.query(
          `SELECT to_regclass('material_study_history') AS name`,
        )
      ).rows[0].name,
    ).toBeNull();
    expect(
      (
        await client.query(
          `SELECT to_regprocedure('remove_material_study_history()') AS name`,
        )
      ).rows[0].name,
    ).toBeNull();
    expect(await snapshot()).toEqual(before);
    await applyMigration(client, schema, migration);
    expect(await count()).toBe('0');
    const indexes = (
      await client.query<{ indexname: string }>(
        'SELECT indexname FROM pg_indexes WHERE schemaname=$1 AND tablename=$2',
        [schema, 'material_study_history'],
      )
    ).rows.map((row) => row.indexname);
    expect(indexes).toEqual(
      expect.arrayContaining([
        'material_study_history_pkey',
        'material_study_history_user_id_opened_at_idx',
        'material_study_history_material_id_idx',
      ]),
    );
  });

  it('cascades account and hard material deletion without deleting unrelated account activity', async () => {
    await insert();
    await client.query('DELETE FROM users WHERE id=$1', [owner]);
    expect(
      (await client.query('SELECT user_id FROM material_study_history')).rows,
    ).toEqual([{ user_id: other }]);
    await client.query('DELETE FROM materials WHERE id=$1', [material]);
    expect(await count()).toBe('0');
    expect(
      (await client.query('SELECT id FROM users WHERE id=$1', [other]))
        .rowCount,
    ).toBe(1);
  });

  it('deletes activity on soft deletion or removal and never recreates it on restoration', async () => {
    for (const change of [
      'is_deleted = true',
      "publication_status = 'REMOVED'",
    ]) {
      await insert();
      await client.query(`UPDATE materials SET ${change} WHERE id=$1`, [
        material,
      ]);
      expect(await count()).toBe('0');
      await client.query(
        `UPDATE materials SET is_deleted=false, publication_status='PUBLISHED' WHERE id=$1`,
        [material],
      );
      expect(await count()).toBe('0');
    }
    expect(await snapshot()).toEqual(before);
  });

  it('does not confuse temporary hiding with removal', async () => {
    await insert();
    await client.query(
      `UPDATE materials SET publication_status='HIDDEN', hidden_at=now() WHERE id=$1`,
      [material],
    );
    expect(await count()).toBe('2');
  });
});
