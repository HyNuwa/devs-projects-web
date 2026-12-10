import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  applyMigration,
  applyMigrationsBefore,
  uniqueSchemaName,
} from './support/apply-migrations';

const url = process.env.MIGRATION_TEST_DATABASE_URL ?? process.env.DATABASE_URL;
const migration = '20261210000000_publication_tags';
const schema = uniqueSchemaName('publication_tags');
const author = '10000000-0000-4000-8000-000000000001';
const faculty = '00000000-0000-4000-8000-00000000f001';

describe.skipIf(!url)(migration, () => {
  const db = new Client({ connectionString: url });
  beforeAll(async () => {
    await db.connect();
    const version = Number(
      (await db.query('SHOW server_version_num')).rows[0].server_version_num,
    );
    expect(Math.floor(version / 10000)).toBe(18);
    await db.query('BEGIN');
    await applyMigrationsBefore(db, schema, migration);
  });
  afterAll(async () => {
    await db.query('ROLLBACK');
    await db.end();
  });

  it('roundtrips up/down/up without altering existing notices or events', async () => {
    await db.query(
      "INSERT INTO users(id,username,email,password_hash,updated_at) VALUES ($1,'tag_owner','tag-owner@test.invalid','x',now())",
      [author],
    );
    const {
      rows: [event],
    } = await db.query(
      `
      INSERT INTO events(id,author_id,faculty_id,title,description,normalized_title,category,audience,modality,updated_at)
      VALUES (gen_random_uuid(),$1,$2,'Taller','Taller existente','taller','WORKSHOP','UNIVERSITY','IN_PERSON',now())
      RETURNING id`,
      [author, faculty],
    );
    const {
      rows: [notice],
    } = await db.query(
      `
      INSERT INTO classified_notices(id,author_id,faculty_id,intent,title,description,normalized_title,
        normalized_description,contact_method,contact_value,expires_at,updated_at)
      VALUES (gen_random_uuid(),$1,$2,'SEEK_TUTORING','Tutoría','Aviso previo','tutoria','aviso previo',
        'EMAIL','tag-owner@test.invalid',now() + interval '1 day',now())
      RETURNING id`,
      [author, faculty],
    );
    const prior = async () => ({
      events: (await db.query('SELECT * FROM events ORDER BY id')).rows,
      notices: (await db.query('SELECT * FROM classified_notices ORDER BY id'))
        .rows,
    });
    const before = await prior();
    await applyMigration(db, schema, migration);
    const count = async () =>
      (await db.query('SELECT count(*)::int AS n FROM publication_tags'))
        .rows[0].n;
    expect(await count()).toBe(0);
    await db.query(
      `
      INSERT INTO publication_tags(event_id,notice_id,key,label,position)
      VALUES ($1,NULL,'calculo','cálculo',0),(NULL,$2,'calculo','cálculo',0)`,
      [event.id, notice.id],
    );
    expect(await count()).toBe(2);
    expect(await prior()).toEqual(before);
    await db.query(
      await readFile(
        resolve('prisma/migrations', migration, 'rollback.sql'),
        'utf8',
      ),
    );
    expect(
      (await db.query("SELECT to_regclass('publication_tags') AS name")).rows[0]
        .name,
    ).toBeNull();
    expect(await prior()).toEqual(before);
    await applyMigration(db, schema, migration);
    expect(await count()).toBe(0);
    expect(await prior()).toEqual(before);
  });
});
