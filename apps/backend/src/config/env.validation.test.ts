import 'reflect-metadata';
import { describe, expect, it } from 'vitest';

import { validate } from './env.validation';

const base = { DATABASE_URL: 'postgres://db', JWT_SECRET: 'jwt' };
const smtp = {
  SMTP_HOST: 'smtp.example.com',
  SMTP_PORT: '587',
  SMTP_USER: 'smtp-user',
  SMTP_PASS: 'smtp-password',
  FROM_EMAIL: 'noreply@example.com',
};
const production = {
  ...base,
  ...smtp,
  NODE_ENV: 'production',
  REDIS_URL: 'redis://localhost:6379',
  RATE_LIMIT_SECRET: 'b3f1c9a27e584d0c9a1f6e2d7c4b8a90',
};

describe('validate (production SMTP variables)', () => {
  it.each(Object.keys(smtp))('requires a non-blank %s', (name) => {
    const config: Record<string, unknown> = { ...production };
    delete config[name];
    const message = `${name}: required in production`;

    expect(() => validate(config)).toThrow(message);
    expect(() => validate({ ...config, [name]: '' })).toThrow(message);
    expect(() => validate({ ...config, [name]: '   ' })).toThrow(message);
  });

  it.each(['development', 'test'])(
    'keeps the mail defaults in %s without SMTP settings',
    (NODE_ENV) => {
      expect(validate({ ...base, NODE_ENV })).toMatchObject({
        SMTP_HOST: 'localhost',
        SMTP_PORT: 1025,
        SMTP_USER: '',
        SMTP_PASS: '',
        FROM_EMAIL: 'noreply@devsproject.local',
      });
    },
  );
});

describe('validate (rate limiting variables)', () => {
  it('runs without Redis in development, with a fixed secret and no proxy', () => {
    const config = validate(base);
    expect(config.REDIS_URL).toBeUndefined();
    expect(config.RATE_LIMIT_SECRET).toEqual(expect.any(String));
    expect(config.TRUST_PROXY).toBe(0);
  });

  it('starts in production with Redis and a secret', () => {
    expect(() => validate(production)).not.toThrow();
  });

  it('refuses production without REDIS_URL, naming it', () => {
    const { REDIS_URL: _omit, ...config } = production;
    expect(() => validate(config)).toThrow(/REDIS_URL/);
  });

  it('refuses production without RATE_LIMIT_SECRET, naming it', () => {
    const { RATE_LIMIT_SECRET: _omit, ...config } = production;
    expect(() => validate(config)).toThrow(/RATE_LIMIT_SECRET/);
  });

  it('refuses the development secret or a short one in production', () => {
    for (const secret of ['devsproject-dev-rate-limit-secret', 'corto']) {
      expect(() =>
        validate({ ...production, RATE_LIMIT_SECRET: secret }),
      ).toThrow(/RATE_LIMIT_SECRET/);
    }
  });

  it('reads TRUST_PROXY as a hop count', () => {
    expect(validate({ ...base, TRUST_PROXY: '1' }).TRUST_PROXY).toBe(1);
    expect(() => validate({ ...base, TRUST_PROXY: '-1' })).toThrow(
      /TRUST_PROXY/,
    );
  });

  describe('validate (insignias calendar)', () => {
    it('leaves the Primera camada window unset by default', () => {
      const config = validate(base);
      expect(config.FOUNDER_WINDOW_START).toBeUndefined();
      expect(config.FOUNDER_WINDOW_END).toBeUndefined();
    });

    it('accepts ISO dates and refuses anything else, naming the variable', () => {
      expect(
        validate({
          ...base,
          FOUNDER_WINDOW_START: '2026-03-01',
          FOUNDER_WINDOW_END: '2026-07-31',
        }).FOUNDER_WINDOW_END,
      ).toBe('2026-07-31');
      expect(() =>
        validate({ ...base, FOUNDER_WINDOW_START: 'marzo' }),
      ).toThrow(/FOUNDER_WINDOW_START/);
    });
  });

  it('refuses half a Primera camada window', () => {
    expect(() =>
      validate({ ...base, FOUNDER_WINDOW_START: '2026-03-01' }),
    ).toThrow(/FOUNDER_WINDOW_END/);
  });
});
