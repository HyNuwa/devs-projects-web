import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '@/lib/api';
import { getMochilaNews } from '@/lib/mochila-news-client';
import {
  loginHrefForCurrentLocation,
  redirectSuspended,
  redirectToLogin,
} from '@/lib/auth-return-path';

vi.mock('@/lib/auth-return-path', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/auth-return-path')>()),
  redirectToLogin: vi.fn(),
  redirectSuspended: vi.fn(),
}));

const unauthorized: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
  throw new AxiosError('Unauthorized', AxiosError.ERR_BAD_REQUEST, config, null, {
    config,
    data: { statusCode: 401 },
    headers: {},
    status: 401,
    statusText: 'Unauthorized',
  });
};

describe('api 401 interceptor', () => {
  beforeEach(() => {
    vi.mocked(redirectToLogin).mockReset();
    window.history.pushState({}, '', '/buscar?q=parcial&archivo=material-1');
  });

  afterEach(() => {
    window.history.pushState({}, '', '/');
  });

  it('keeps a visitor on the public page when a background read opts out of the redirect', async () => {
    await expect(
      api.get('/materials/material-1/viewer-state', {
        adapter: unauthorized,
        skipAuthRedirect: true,
      }),
    ).rejects.toMatchObject({ response: { status: 401 } });

    expect(redirectToLogin).not.toHaveBeenCalled();
  });

  it('does not interrupt public browsing when the header news session has expired', async () => {
    const adapter = api.defaults.adapter;
    api.defaults.adapter = unauthorized;
    try {
      await expect(getMochilaNews(1, 3, { skipAuthRedirect: true })).rejects.toMatchObject({
        response: { status: 401 },
      });
      expect(redirectToLogin).not.toHaveBeenCalled();
    } finally {
      api.defaults.adapter = adapter;
    }
  });

  it('sends an expired private news page to login instead of an endless retry', async () => {
    window.history.pushState({}, '', '/mi-espacio/novedades');
    const adapter = api.defaults.adapter;
    api.defaults.adapter = unauthorized;
    try {
      await expect(getMochilaNews(1, 12)).rejects.toMatchObject({ response: { status: 401 } });
      expect(redirectToLogin).toHaveBeenCalledWith(true);
      expect(loginHrefForCurrentLocation()).toBe('/auth/login?redirect=%2Fmi-espacio%2Fnovedades');
    } finally {
      api.defaults.adapter = adapter;
    }
  });

  it('still sends a user-initiated mutation to login with a same-origin return path', async () => {
    await expect(
      api.put(
        '/materials/material-1/helpfulness',
        { isHelpful: true },
        {
          adapter: unauthorized,
        },
      ),
    ).rejects.toMatchObject({ response: { status: 401 } });

    expect(redirectToLogin).toHaveBeenCalledTimes(1);
    expect(redirectToLogin).toHaveBeenCalledWith(true);
    expect(loginHrefForCurrentLocation()).toBe(
      '/auth/login?redirect=%2Fbuscar%3Fq%3Dparcial%26archivo%3Dmaterial-1',
    );
  });

  it('does not redirect when the session probe itself is unauthorized', async () => {
    await expect(api.get('/auth/me', { adapter: unauthorized })).rejects.toMatchObject({
      response: { status: 401 },
    });

    expect(redirectToLogin).not.toHaveBeenCalled();
  });
});

type Session = { refreshes: number; refreshFails?: boolean; authorized: boolean };

/** The API as the browser sees it: a 401 until /auth/refresh rotates the cookies. */
const sessionApi =
  (session: Session): AxiosAdapter =>
  async (config: InternalAxiosRequestConfig) => {
    if (config.url === '/auth/refresh') {
      session.refreshes += 1;
      if (session.refreshFails) return unauthorized(config);
      session.authorized = true;
      return {
        config,
        data: { user: { id: 'user-1' } },
        headers: {},
        status: 200,
        statusText: 'OK',
      };
    }
    if (!session.authorized) return unauthorized(config);
    return { config, data: { url: config.url }, headers: {}, status: 200, statusText: 'OK' };
  };

describe('api expired-session refresh', () => {
  const defaultAdapter = api.defaults.adapter;

  beforeEach(() => {
    vi.mocked(redirectToLogin).mockReset();
    window.history.pushState({}, '', '/mi-espacio');
  });

  afterEach(() => {
    api.defaults.adapter = defaultAdapter;
    window.history.pushState({}, '', '/');
  });

  it('refreshes an expired access token and replays the request instead of logging out', async () => {
    const session: Session = { refreshes: 0, authorized: false };

    api.defaults.adapter = sessionApi(session);

    const response = await api.get('/mochila/news');

    expect(response.data).toEqual({ url: '/mochila/news' });
    expect(session.refreshes).toBe(1);
    expect(redirectToLogin).not.toHaveBeenCalled();
  });

  it('keeps the session on load: the /auth/me probe refreshes too', async () => {
    const session: Session = { refreshes: 0, authorized: false };

    api.defaults.adapter = sessionApi(session);

    const response = await api.get('/auth/me');

    expect(response.status).toBe(200);
    expect(session.refreshes).toBe(1);
  });

  it('shares one refresh between requests that expire together', async () => {
    const session: Session = { refreshes: 0, authorized: false };
    api.defaults.adapter = sessionApi(session);

    const responses = await Promise.all([
      api.get('/mochila/news'),
      api.get('/materials/material-1/viewer-state'),
      api.put('/materials/material-1/helpfulness', { isHelpful: true }),
    ]);

    expect(responses.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(session.refreshes).toBe(1);
  });

  it('sends the user to login once when the refresh token is gone too', async () => {
    const session: Session = { refreshes: 0, refreshFails: true, authorized: false };

    api.defaults.adapter = sessionApi(session);

    await expect(
      api.put('/materials/material-1/helpfulness', { isHelpful: true }),
    ).rejects.toMatchObject({ response: { status: 401 } });

    expect(session.refreshes).toBe(1);
    expect(redirectToLogin).toHaveBeenCalledTimes(1);
    expect(redirectToLogin).toHaveBeenCalledWith(true);
  });

  it('refreshes background reads but keeps them off the login redirect when that fails', async () => {
    const session: Session = { refreshes: 0, refreshFails: true, authorized: false };

    api.defaults.adapter = sessionApi(session);

    await expect(api.get('/mochila/news', { skipAuthRedirect: true })).rejects.toMatchObject({
      response: { status: 401 },
    });

    expect(session.refreshes).toBe(1);
    expect(redirectToLogin).not.toHaveBeenCalled();
  });

  it('does not refresh when the credentials themselves are rejected', async () => {
    const session: Session = { refreshes: 0, authorized: false };

    api.defaults.adapter = sessionApi(session);

    await expect(
      api.post('/auth/login', { email: 'a@b.c', password: 'wrong' }),
    ).rejects.toMatchObject({ response: { status: 401 } });

    expect(session.refreshes).toBe(0);
  });

  it('replays a request at most once', async () => {
    let calls = 0;
    let refreshes = 0;
    api.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        refreshes += 1;
        return { config, data: {}, headers: {}, status: 200, statusText: 'OK' };
      }
      calls += 1;
      return unauthorized(config);
    };

    await expect(api.get('/mochila/news')).rejects.toMatchObject({
      response: { status: 401 },
    });

    expect(calls).toBe(2);
    expect(refreshes).toBe(1);
    expect(redirectToLogin).toHaveBeenCalledTimes(1);
  });
});

const forbidden =
  (code: string): AxiosAdapter =>
  async (config: InternalAxiosRequestConfig) => {
    throw new AxiosError('Forbidden', AxiosError.ERR_BAD_REQUEST, config, null, {
      config,
      data: { statusCode: 403, code },
      headers: {},
      status: 403,
      statusText: 'Forbidden',
    });
  };

describe('api 403 ACCOUNT_SUSPENDED interceptor', () => {
  beforeEach(() => {
    vi.mocked(redirectSuspended).mockReset();
  });

  it('ends the session of an account suspended while signed in', async () => {
    await expect(
      api.post('/reports', {}, { adapter: forbidden('ACCOUNT_SUSPENDED') }),
    ).rejects.toMatchObject({ response: { status: 403 } });

    expect(redirectSuspended).toHaveBeenCalledTimes(1);
  });

  it('leaves other refusals to the page', async () => {
    await expect(
      api.post('/reports', {}, { adapter: forbidden('ACCOUNT_MUTED') }),
    ).rejects.toMatchObject({ response: { status: 403 } });

    expect(redirectSuspended).not.toHaveBeenCalled();
  });
});
