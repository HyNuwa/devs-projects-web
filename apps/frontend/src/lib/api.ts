import axios from 'axios';

import { redirectSuspended, redirectToLogin } from '@/lib/auth-return-path';

declare module 'axios' {
  interface AxiosRequestConfig {
    /**
     * Background, viewer-only reads on public pages set this so a 401 (anonymous visitor or
     * expired session) degrades the private UI instead of hard-redirecting to login.
     * User-initiated mutations leave it unset and still send the visitor to login.
     */
    skipAuthRedirect?: boolean;
    /** Marks the replay after a session refresh, so a second 401 ends the session. */
    retriedAfterRefresh?: boolean;
    /** Cross-tab refresh generation when the request left this tab. */
    refreshGeneration?: number;
  }
}

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api/v1',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// A 401 from these means wrong credentials, not an expired access token.
const credentialPaths = ['/auth/login', '/auth/register', '/auth/refresh'];

const REFRESH_LOCK_NAME = 'devs-projects-auth-refresh';
const REFRESH_GENERATION_KEY = 'devs-projects:auth-refresh-gen';

let pendingRefresh: Promise<boolean> | null = null;

function readRefreshGeneration(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(REFRESH_GENERATION_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeRefreshGeneration(generation: number): void {
  try {
    window.localStorage.setItem(REFRESH_GENERATION_KEY, String(generation));
  } catch {
    // Storage may be unavailable in restricted contexts; degrade to per-tab refresh.
  }
}

api.interceptors.request.use((config) => {
  config.refreshGeneration = readRefreshGeneration();
  return config;
});

async function withRefreshLock(task: () => Promise<boolean>): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return Boolean(await navigator.locks.request(REFRESH_LOCK_NAME, task));
  }
  return task();
}

/** Rotates the session cookies once across all requests and tabs that expired together. */
function refreshSession(failedRequestGeneration: number): Promise<boolean> {
  pendingRefresh ??= withRefreshLock(async () => {
    const currentGeneration = readRefreshGeneration();
    if (currentGeneration > failedRequestGeneration) {
      return true;
    }
    try {
      await api.post('/auth/refresh', undefined, { skipAuthRedirect: true });
      writeRefreshGeneration(currentGeneration + 1);
      return true;
    } catch {
      return false;
    }
  }).finally(() => {
    pendingRefresh = null;
  });
  return pendingRefresh;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;
    const requestPath = typeof config?.url === 'string' ? config.url : '';
    if (
      error.response?.status === 401 &&
      config &&
      config.retriedAfterRefresh !== true &&
      typeof window !== 'undefined' &&
      !credentialPaths.includes(requestPath) &&
      (await refreshSession(config.refreshGeneration ?? readRefreshGeneration()))
    ) {
      return api.request({ ...config, retriedAfterRefresh: true });
    }
    if (
      error.response?.status === 401 &&
      error.config?.skipAuthRedirect !== true &&
      typeof window !== 'undefined' &&
      window.location.pathname !== '/auth/login' &&
      !requestPath.startsWith('/auth/')
    ) {
      redirectToLogin(true);
    }
    // An access token issued before a suspensión still reaches the API, which refuses
    // every write: close that session.
    if (
      error.response?.status === 403 &&
      error.response?.data?.code === 'ACCOUNT_SUSPENDED' &&
      !requestPath.startsWith('/auth/')
    ) {
      redirectSuspended();
    }
    return Promise.reject(error);
  },
);

export { api };
