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
const migration = '20261208030000_mochila_impact_snapshots';
const schema = uniqueSchemaName('mochila_impact');
const owner = '10000000-0000-4000-8000-000000000001';
const other = '10000000-0000-4000-8000-000000000002';
const subject = '30000000-0000-4000-8000-000000000001';
const material = '40000000-0000-4000-8000-000000000001';
describe.skipIf(!url)('Mochila impact migration (PostgreSQL18)', () => {
  const db = new Client({ connectionString: url });
  const prior = async () => ({
    users: (
      await db.query('SELECT to_jsonb(t) AS row FROM users t ORDER BY id')
    ).rows,
    materials: (
      await db.query('SELECT to_jsonb(t) AS row FROM materials t ORDER BY id')
    ).rows,
  });
  const insert = () =>
    db.query(
      'INSERT INTO material_impact_snapshots(user_id,material_id,helpful_count,last_viewed_at) VALUES ($1,$2,2,now())',
      [owner, material],
    );
  let before: unknown;
  beforeAll(async () => {
    await db.connect();
    const version = Number(
      (await db.query('SHOW server_version_num')).rows[0].server_version_num,
    );
    expect(version).toBeGreaterThanOrEqual(180000);
    expect(version).toBeLessThan(190000);
    await db.query('BEGIN');
    await applyMigrationsBefore(db, schema, migration);
    await db.query(
      "INSERT INTO users(id,username,email,password_hash,updated_at) VALUES ($1,'impact_owner','impact-owner@test.invalid','x',now()),($2,'impact_other','impact-other@test.invalid','x',now())",
      [owner, other],
    );
    await db.query(
      "INSERT INTO subjects(id,faculty_id,code,name,updated_at) VALUES ($1,'00000000-0000-4000-8000-00000000f001','IMPACT-MIGRATION','Álgebra',now())",
      [subject],
    );
    await db.query(
      "INSERT INTO materials(id,title,author_id,subject_id,file_url,file_type,file_size,resource_type,updated_at) VALUES ($1,'Existing material',$2,$3,'/impact.pdf','pdf',10,'APUNTE',now())",
      [material, other, subject],
    );
    before = await prior();
  });
  beforeEach(async () => {
    await db.query('SAVEPOINT test_case');
    await applyMigration(db, schema, migration);
  });
  afterEach(async () => {
    await db.query('ROLLBACK TO SAVEPOINT test_case');
  });
  afterAll(async () => {
    await db.query('ROLLBACK');
    await db.end();
  });
  it('roundtrips up/down/up preserving all existing content', async () => {
    await insert();
    expect(await prior()).toEqual(before);
    await db.query(
      await readFile(
        resolve('prisma/migrations', migration, 'rollback.sql'),
        'utf8',
      ),
    );
    expect(
      (
        await db.query(
          "SELECT to_regclass('material_impact_snapshots') AS name",
        )
      ).rows[0].name,
    ).toBeNull();
    expect(await prior()).toEqual(before);
    await applyMigration(db, schema, migration);
    await insert();
    expect(
      (await db.query('SELECT helpful_count FROM material_impact_snapshots'))
        .rows,
    ).toEqual([{ helpful_count: 2 }]);
    expect(await prior()).toEqual(before);
  });
  it('rejects negative totals and cascades account/material removal without deleting other content', async () => {
    await insert();
    await db.query('SAVEPOINT invalid');
    await expect(
      db.query('UPDATE material_impact_snapshots SET helpful_count=-1'),
    ).rejects.toMatchObject({ code: '23514' });
    await db.query('ROLLBACK TO SAVEPOINT invalid');
    await db.query('DELETE FROM users WHERE id=$1', [owner]);
    expect(
      (await db.query('SELECT count(*)::int n FROM material_impact_snapshots'))
        .rows[0].n,
    ).toBe(0);
    expect(
      (await db.query('SELECT count(*)::int n FROM materials')).rows[0].n,
    ).toBe(1);
    await db.query(
      'INSERT INTO material_impact_snapshots(user_id,material_id,helpful_count,last_viewed_at) VALUES ($1,$2,0,now())',
      [other, material],
    );
    await db.query('DELETE FROM materials WHERE id=$1', [material]);
    expect(
      (await db.query('SELECT count(*)::int n FROM material_impact_snapshots'))
        .rows[0].n,
    ).toBe(0);
    expect(
      (await db.query('SELECT count(*)::int n FROM users')).rows[0].n,
    ).toBe(1);
  });
});
