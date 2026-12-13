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

let pendingRefresh: Promise<boolean> | null = null;

/** Rotates the session cookies once for every request that expired together. */
function refreshSession(): Promise<boolean> {
  pendingRefresh ??= api
    .post('/auth/refresh', undefined, { skipAuthRedirect: true })
    .then(
      () => true,
      () => false,
    )
    .finally(() => {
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
      (await refreshSession())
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
