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
const migration = '20261208031000_mochila_visit_marker';
const schema = uniqueSchemaName('mochila_visit');
const owner = '10000000-0000-4000-8000-000000000001';
describe.skipIf(!url)('Mochila visit marker migration (PostgreSQL18)', () => {
  const db = new Client({ connectionString: url });
  let before: unknown;
  const prior = async () => ({
    users: (
      await db.query('SELECT to_jsonb(t) AS row FROM users t ORDER BY id')
    ).rows,
    snapshots: (
      await db.query(
        'SELECT to_jsonb(t) AS row FROM material_impact_snapshots t ORDER BY user_id,material_id',
      )
    ).rows,
  });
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
      "INSERT INTO users(id,username,email,password_hash,updated_at) VALUES ($1,'visit_owner','visit-owner@test.invalid','x',now())",
      [owner],
    );
    await db.query(
      "INSERT INTO subjects(id,faculty_id,code,name,updated_at) VALUES('30000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-00000000f001','VISIT-MIGRATION','Álgebra',now())",
    );
    await db.query(
      "INSERT INTO materials(id,title,author_id,subject_id,file_url,file_type,file_size,resource_type,updated_at) VALUES('40000000-0000-4000-8000-000000000001','Existing contribution',$1,'30000000-0000-4000-8000-000000000001','/visit.pdf','pdf',10,'APUNTE',now())",
      [owner],
    );
    await db.query(
      "INSERT INTO material_impact_snapshots(user_id,material_id,helpful_count,last_viewed_at) VALUES($1,'40000000-0000-4000-8000-000000000001',2,now())",
      [owner],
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
  it('roundtrips up/down/up without altering prior users or contribution snapshots', async () => {
    await db.query(
      'INSERT INTO mochila_visits(user_id,last_viewed_at) VALUES($1,now())',
      [owner],
    );
    expect(await prior()).toEqual(before);
    await db.query(
      await readFile(
        resolve('prisma/migrations', migration, 'rollback.sql'),
        'utf8',
      ),
    );
    expect(
      (await db.query("SELECT to_regclass('mochila_visits') AS name")).rows[0]
        .name,
    ).toBeNull();
    expect(await prior()).toEqual(before);
    await applyMigration(db, schema, migration);
    expect(
      (await db.query('SELECT count(*)::int n FROM mochila_visits')).rows[0].n,
    ).toBe(0);
    expect(await prior()).toEqual(before);
  });
  it('retains one reference per owner and cascades account removal', async () => {
    for (let visit = 0; visit < 2; visit++)
      await db.query(
        'INSERT INTO mochila_visits(user_id,last_viewed_at) VALUES($1,now()) ON CONFLICT(user_id) DO UPDATE SET last_viewed_at=excluded.last_viewed_at',
        [owner],
      );
    expect(
      (await db.query('SELECT count(*)::int n FROM mochila_visits')).rows[0].n,
    ).toBe(1);
    await db.query('DELETE FROM materials WHERE author_id=$1', [owner]);
    await db.query('DELETE FROM users WHERE id=$1', [owner]);
    expect(
      (await db.query('SELECT count(*)::int n FROM mochila_visits')).rows[0].n,
    ).toBe(0);
  });
});
