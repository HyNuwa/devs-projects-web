import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '@/lib/api';
import type { DeclaredCareer } from '@/lib/study-plans-client';
import { useAuthStore } from '@/stores/authStore';
import { resetUbicacionStore, UBICACION_STORAGE_KEY } from '@/stores/ubicacionStore';
import type { User } from '@/types/auth';

import { useEventViewer } from './use-event-filters';

vi.mock('@/lib/api', () => ({ api: { get: vi.fn() } }));

const fi = { id: 'faculty-fi', name: 'Facultad de Ingeniería', shortName: 'FI' };

const student: User = {
  id: 'user-1',
  username: 'ana',
  email: 'ana@example.com',
  role: 'USER',
  displayName: 'Ana',
  bio: null,
  avatarUrl: null,
  emailVerified: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const fiCareer: DeclaredCareer = {
  careerId: 'career-inf',
  status: 'ACTIVE',
  declaredAt: '2026-02-01T00:00:00.000Z',
  career: { id: 'career-inf', name: 'Ingeniería Informática', code: 'INF' },
  faculty: fi,
  university: { id: 'university-unju', name: 'Universidad Nacional de Jujuy', shortName: 'UNJU' },
};

/** The «¿Qué estudiás?» choice remembered on this device. */
function rememberDevice(universityShortName: string, facultyShortName: string) {
  localStorage.setItem(
    UBICACION_STORAGE_KEY,
    JSON.stringify({
      universityId: `university-${universityShortName}`,
      universityShortName,
      facultyId: `faculty-${facultyShortName}`,
      facultyShortName,
    }),
  );
}

function serveCareers(careers: DeclaredCareer[]) {
  vi.mocked(api.get).mockImplementation(async (path: string) => {
    if (path === '/users/me/study-plans') return { data: careers };
    throw new Error(`Unexpected request: ${path}`);
  });
}

async function viewer() {
  const { result } = renderHook(() => useEventViewer());
  await waitFor(() => expect(result.current.viewerReady).toBe(true));
  return result.current;
}

beforeEach(() => {
  vi.mocked(api.get).mockReset();
  localStorage.clear();
  resetUbicacionStore();
  useAuthStore.setState({ isLoading: false, user: null });
});

afterEach(() => {
  cleanup();
  useAuthStore.setState({ isLoading: true, user: null });
});

// openspec events/discovery «Eventos listing»: the viewer's facultad is the
// facultades of their carreras when signed in, otherwise the device choice.
describe('useEventViewer', () => {
  describe('a signed-in viewer without carreras', () => {
    it('uses the facultad chosen on this device', async () => {
      useAuthStore.setState({ isLoading: false, user: student });
      rememberDevice('UNJU', 'FI');
      serveCareers([]);

      expect(await viewer()).toMatchObject({
        signedIn: true,
        deviceFaculty: 'faculty-FI',
        hasFaculty: true,
      });
    });

    it('has no facultad without a device choice', async () => {
      useAuthStore.setState({ isLoading: false, user: student });
      serveCareers([]);

      expect(await viewer()).toMatchObject({
        signedIn: true,
        deviceFaculty: undefined,
        hasFaculty: false,
      });
    });

    it('uses a device facultad of any universidad', async () => {
      useAuthStore.setState({ isLoading: false, user: student });
      rememberDevice('UBA', 'FIUBA');
      serveCareers([]);

      expect(await viewer()).toMatchObject({ deviceFaculty: 'faculty-FIUBA', hasFaculty: true });
    });
  });

  it('a signed-in viewer with carreras sends no device facultad and has a facultad', async () => {
    useAuthStore.setState({ isLoading: false, user: student });
    rememberDevice('UNJU', 'FI');
    serveCareers([fiCareer]);

    expect(await viewer()).toMatchObject({
      signedIn: true,
      deviceFaculty: undefined,
      hasFaculty: true,
    });
  });

  describe('a signed-out visitor', () => {
    it('uses the facultad chosen on this device', async () => {
      rememberDevice('UNJU', 'FI');

      expect(await viewer()).toMatchObject({
        signedIn: false,
        deviceFaculty: 'faculty-FI',
        hasFaculty: true,
      });
    });

    it('has no facultad without a device choice', async () => {
      expect(await viewer()).toMatchObject({
        signedIn: false,
        deviceFaculty: undefined,
        hasFaculty: false,
      });
    });
  });
});
