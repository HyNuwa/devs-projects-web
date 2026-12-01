import assert from 'node:assert/strict';
import { test } from 'node:test';

import { guardedDatabaseUrl } from './e2e-env.ts';
import { db, disconnect } from './seed-e2e.ts';

test('seed timestamps use the backend UTC clock even with a non-UTC connection option', async () => {
  const url = new URL(guardedDatabaseUrl());
  url.searchParams.set('options', '-c TimeZone=America/Argentina/Buenos_Aires');
  process.env.E2E_DATABASE_URL = url.href;
  try {
    const [session] = await db().$queryRaw<{ sameClock: boolean }[]>`
      SELECT CURRENT_TIMESTAMP::timestamp = CURRENT_TIMESTAMP AT TIME ZONE 'UTC' AS "sameClock"
    `;
    assert.equal(session.sameClock, true);
  } finally {
    await disconnect();
  }
});
