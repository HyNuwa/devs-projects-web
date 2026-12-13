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
    localStorage.clear();
    vi.mocked(redirectToLogin).mockReset();
    window.history.pushState({}, '', '/mi-espacio');
  });

  afterEach(() => {
    localStorage.clear();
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

/** In-memory FIFO Web Locks implementation shared by simulated browser tabs. */
function installMockWebLocks() {
  const tails = new Map<string, Promise<unknown>>();
  const locks = {
    request: <T>(name: string, callback: () => Promise<T>): Promise<T> => {
      const prev = tails.get(name) ?? Promise.resolve();
      const next = prev.then(callback, callback);
      tails.set(
        name,
        next.then(
          () => undefined,
          () => undefined,
        ),
      );
      return next;
    },
  };
  Object.defineProperty(navigator, 'locks', {
    value: locks,
    configurable: true,
    writable: true,
  });
}

type RotatingSession = {
  authorized: boolean;
  refreshToken: string | null;
  refreshes: number;
};

/** Simulates a shared browser cookie jar against single-use refresh token rotation. */
const rotatingSessionApi =
  (session: RotatingSession, refreshDelayMs = 15): AxiosAdapter =>
  async (config: InternalAxiosRequestConfig) => {
    if (config.url === '/auth/refresh') {
      const sentToken = session.refreshToken;
      session.refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, refreshDelayMs));
      if (!sentToken || sentToken !== session.refreshToken) {
        return unauthorized(config);
      }
      session.refreshToken = `rt-${session.refreshes + 1}`;
      session.authorized = true;
      return {
        config,
        data: { user: { id: 'user-1' } },
        headers: {},
        status: 201,
        statusText: 'Created',
      };
    }
    if (!session.authorized) return unauthorized(config);
    return { config, data: { url: config.url }, headers: {}, status: 200, statusText: 'OK' };
  };

describe('api cross-tab concurrent refresh', () => {
  const originalLocks = Object.getOwnPropertyDescriptor(navigator, 'locks');

  beforeEach(() => {
    localStorage.clear();
    installMockWebLocks();
    vi.mocked(redirectToLogin).mockReset();
    window.history.pushState({}, '', '/mi-espacio/novedades');
  });

  afterEach(() => {
    localStorage.clear();
    if (originalLocks) {
      Object.defineProperty(navigator, 'locks', originalLocks);
    } else {
      delete (navigator as { locks?: unknown }).locks;
    }
    window.history.pushState({}, '', '/');
  });

  async function loadTwoTabs(adapter: AxiosAdapter) {
    vi.resetModules();
    const { api: tabA } = await import('@/lib/api');
    vi.resetModules();
    const { api: tabB } = await import('@/lib/api');
    tabA.defaults.adapter = adapter;
    tabB.defaults.adapter = adapter;
    return { tabA, tabB };
  }

  it('keeps both tabs signed in when they refresh the same expired session at the same moment', async () => {
    const session: RotatingSession = {
      authorized: false,
      refreshToken: 'rt-1',
      refreshes: 0,
    };
    const { tabA, tabB } = await loadTwoTabs(rotatingSessionApi(session));

    const [resA, resB] = await Promise.all([tabA.get('/auth/me'), tabB.get('/auth/me')]);

    expect(resA.status).toBe(200);
    expect(resB.status).toBe(200);
    expect(session.refreshes).toBe(1);
    expect(redirectToLogin).not.toHaveBeenCalled();
  });

  it('keeps both tabs on private pages without redirecting the second tab to login', async () => {
    const session: RotatingSession = {
      authorized: false,
      refreshToken: 'rt-1',
      refreshes: 0,
    };
    const { tabA, tabB } = await loadTwoTabs(rotatingSessionApi(session));

    const [resA, resB] = await Promise.all([tabA.get('/mochila/news'), tabB.get('/mochila/news')]);

    expect(resA.status).toBe(200);
    expect(resB.status).toBe(200);
    expect(session.refreshes).toBe(1);
    expect(redirectToLogin).not.toHaveBeenCalled();
  });

  it('still signs out both tabs when the refresh token itself is invalid', async () => {
    const session: RotatingSession = {
      authorized: false,
      refreshToken: null,
      refreshes: 0,
    };
    const { tabA, tabB } = await loadTwoTabs(rotatingSessionApi(session));

    const results = await Promise.allSettled([
      tabA.get('/mochila/news'),
      tabB.get('/mochila/news'),
    ]);

    expect(results.every((r) => r.status === 'rejected')).toBe(true);
    expect(redirectToLogin).toHaveBeenCalledTimes(2);
  });

  it('refreshes again on a later expiry cycle after an earlier cross-tab refresh', async () => {
    const session: RotatingSession = {
      authorized: false,
      refreshToken: 'rt-1',
      refreshes: 0,
    };
    const { tabA, tabB } = await loadTwoTabs(rotatingSessionApi(session, 5));

    await Promise.all([tabA.get('/auth/me'), tabB.get('/auth/me')]);
    expect(session.refreshes).toBe(1);

    // Simulate access token expiring again later
    await new Promise((resolve) => setTimeout(resolve, 10));
    session.authorized = false;

    const [resA, resB] = await Promise.all([tabA.get('/auth/me'), tabB.get('/auth/me')]);
    expect(resA.status).toBe(200);
    expect(resB.status).toBe(200);
    expect(session.refreshes).toBe(2);
  });

  it('still refreshes after a browser clock rollback', async () => {
    const session: RotatingSession = {
      authorized: false,
      refreshToken: 'rt-1',
      refreshes: 0,
    };
    const { tabA, tabB } = await loadTwoTabs(rotatingSessionApi(session, 5));

    const dateNowSpy = vi.spyOn(Date, 'now').mockReturnValue(2_000_000_000_000);
    try {
      await Promise.all([tabA.get('/auth/me'), tabB.get('/auth/me')]);
      expect(session.refreshes).toBe(1);

      // Clock rolls back by 1 hour
      dateNowSpy.mockReturnValue(2_000_000_000_000 - 3_600_000);
      session.authorized = false;

      const [resA, resB] = await Promise.all([tabA.get('/auth/me'), tabB.get('/auth/me')]);
      expect(resA.status).toBe(200);
      expect(resB.status).toBe(200);
      expect(session.refreshes).toBe(2);
    } finally {
      dateNowSpy.mockRestore();
    }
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
