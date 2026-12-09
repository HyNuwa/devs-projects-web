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
const migration = '20261208020000_mochila_private_collections';
const schema = uniqueSchemaName('mochila_collections');
const owner = '10000000-0000-4000-8000-000000000001';
const other = '10000000-0000-4000-8000-000000000002';
const subject = '30000000-0000-4000-8000-000000000001';
const material = '40000000-0000-4000-8000-000000000001';
const first = '50000000-0000-4000-8000-000000000001';
const second = '50000000-0000-4000-8000-000000000002';

describe.skipIf(!url)('private collections migration (PostgreSQL 18)', () => {
  const client = new Client({ connectionString: url });
  const snapshot = async () => {
    const result: Record<string, unknown> = {};
    for (const table of ['users', 'materials', 'saved_materials'])
      result[table] = (
        await client.query(
          `SELECT to_jsonb(t) AS row FROM ${table} t ORDER BY id`,
        )
      ).rows;
    return result;
  };
  const insert = async () => {
    await client.query(
      "INSERT INTO material_collections(id,user_id,name) VALUES ($1,$3,'First'),($2,$4,'Other')",
      [first, second, owner, other],
    );
    await client.query(
      'INSERT INTO material_collection_items(collection_id,user_id,material_id) VALUES ($1,$3,$5),($2,$4,$5)',
      [first, second, owner, other, material],
    );
  };
  const count = async (table: string) =>
    Number(
      (await client.query<{ n: string }>(`SELECT count(*) AS n FROM ${table}`))
        .rows[0].n,
    );
  let before: unknown;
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
      `INSERT INTO users(id,username,email,password_hash,updated_at) VALUES ($1,'collection_owner','collection-owner@test.invalid','x',now()),($2,'collection_other','collection-other@test.invalid','x',now())`,
      [owner, other],
    );
    await client.query(
      `INSERT INTO subjects(id,faculty_id,code,name,updated_at) VALUES ($1,'00000000-0000-4000-8000-00000000f001','COLLECTION-MIGRATION','Álgebra',now())`,
      [subject],
    );
    await client.query(
      `INSERT INTO materials(id,title,author_id,subject_id,file_url,file_type,file_size,resource_type,updated_at) VALUES ($1,'Existing saved resource',$2,$3,'/collection.pdf','pdf',10,'APUNTE',now())`,
      [material, other, subject],
    );
    await client.query(
      `INSERT INTO saved_materials(id,user_id,material_id) VALUES ('60000000-0000-4000-8000-000000000001',$1,$3),('60000000-0000-4000-8000-000000000002',$2,$3)`,
      [owner, other, material],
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

  it('roundtrips up/down/up preserving prior content and distinct membership', async () => {
    await insert();
    const duplicate = await client.query(
      'INSERT INTO material_collection_items(collection_id,user_id,material_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',
      [first, owner, material],
    );
    expect(duplicate.rowCount).toBe(0);
    expect(await snapshot()).toEqual(before);
    await client.query(
      await readFile(
        resolve('prisma/migrations', migration, 'rollback.sql'),
        'utf8',
      ),
    );
    expect(
      (await client.query("SELECT to_regclass('material_collections') AS name"))
        .rows[0].name,
    ).toBeNull();
    expect(await snapshot()).toEqual(before);
    await applyMigration(client, schema, migration);
    await insert();
    expect(await count('material_collection_items')).toBe(2);
    expect(await snapshot()).toEqual(before);
  });

  it('rejects cross-owner membership even when both accounts saved the same material', async () => {
    await insert();
    await client.query('SAVEPOINT bad_owner');
    await expect(
      client.query(
        'UPDATE material_collection_items SET user_id=$1 WHERE collection_id=$2',
        [other, first],
      ),
    ).rejects.toMatchObject({ code: '23503' });
    await client.query('ROLLBACK TO SAVEPOINT bad_owner');
    expect(await count('material_collection_items')).toBe(2);
  });

  it('cleans bookmark/account memberships while preserving the other owner and source content', async () => {
    await insert();
    await client.query('DELETE FROM saved_materials WHERE user_id=$1', [owner]);
    expect(await count('material_collection_items')).toBe(1);
    expect(await count('material_collections')).toBe(2);
    await client.query('DELETE FROM users WHERE id=$1', [owner]);
    expect(await count('material_collections')).toBe(1);
    expect(await count('saved_materials')).toBe(1);
    expect(await count('materials')).toBe(1);
  });

  it('deletes only membership when removing a collection, and cascades hard material removal', async () => {
    await insert();
    await client.query('DELETE FROM material_collections WHERE id=$1', [first]);
    expect(await count('material_collection_items')).toBe(1);
    expect(await snapshot()).toEqual(before);
    await client.query('DELETE FROM materials WHERE id=$1', [material]);
    expect(await count('material_collection_items')).toBe(0);
    expect(await count('saved_materials')).toBe(0);
    expect(await count('material_collections')).toBe(1);
  });
});
