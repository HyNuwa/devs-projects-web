import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { backendEnv } from './e2e-env.ts';

test('backendEnv uses the process environment and only fills gaps from .env', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devs-e2e-env-'));
  const file = join(dir, '.env');
  const env = { JWT_SECRET: 'from-env', DATABASE_URL: 'postgresql://from-env/test_e2e' };
  try {
    assert.deepEqual(backendEnv(file, env), env);
    writeFileSync(file, 'JWT_SECRET=from-file\nSMTP_HOST="localhost"\n# ignored\n');
    assert.deepEqual(backendEnv(file, env), { ...env, SMTP_HOST: 'localhost' });
    assert.throws(() => backendEnv(join(file, '.env'), env), { code: 'ENOTDIR' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
