import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ClassifiedsListing } from './ClassifiedsListing';
import { api } from '@/lib/api';
import { listNotices } from '@/lib/classifieds-client';

const mock = vi.hoisted(() => ({
  query: '',
  user: null as { id: string } | null,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(mock.query),
}));
vi.mock('@/stores/authStore', () => ({
  useAuthStore: (select: (state: { user: typeof mock.user; isLoading: boolean }) => unknown) =>
    select({ user: mock.user, isLoading: false }),
}));
vi.mock('@/stores/ubicacionStore', () => ({
  useUbicacionStore: (select: (state: { ready: boolean; ubicacion: null }) => unknown) =>
    select({ ready: true, ubicacion: null }),
}));
vi.mock('@/components/events/event-page-parts', () => ({
  useFacultyOptions: () => ({ faculties: [] }),
}));
vi.mock('@/lib/api', () => ({ api: { get: vi.fn() } }));
vi.mock('@/lib/classifieds-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/classifieds-client')>()),
  listNotices: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(api.get).mockResolvedValue({ data: [] });
  vi.mocked(listNotices).mockResolvedValue({ items: [], nextOffset: null });
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  mock.query = '';
  mock.user = null;
});

it('links "Ver todos los avisos" directly to the public listing when signed out on saved view', () => {
  mock.query = 'saved=true';
  render(<ClassifiedsListing />);

  expect(screen.getByRole('link', { name: 'Ver todos los avisos' })).toHaveAttribute(
    'href',
    '/clasificados',
  );
  expect(screen.getByRole('link', { name: 'Ingresá para ver tus guardados' })).toHaveAttribute(
    'href',
    '/auth/login?redirect=%2Fclasificados%3Fsaved%3Dtrue',
  );
  expect(listNotices).not.toHaveBeenCalled();
});

it('preserves active filters and drops saved/offset when exiting saved view while signed out', () => {
  mock.query = 'saved=true&tab=items&q=libro&offset=24';
  render(<ClassifiedsListing />);

  expect(screen.getByRole('link', { name: 'Ver todos los avisos' })).toHaveAttribute(
    'href',
    '/clasificados?tab=items&q=libro',
  );
});

it('still requires login when entering Guardados while signed out', () => {
  mock.query = 'tab=items&offset=24';
  render(<ClassifiedsListing />);

  expect(screen.getByRole('link', { name: 'Guardados' })).toHaveAttribute(
    'href',
    '/auth/login?redirect=%2Fclasificados%3Ftab%3Ditems%26saved%3Dtrue',
  );
});

it('toggles between Guardados and Ver todos los avisos without login redirect when signed in', () => {
  mock.user = { id: 'viewer-1' };
  mock.query = '';
  const { rerender } = render(<ClassifiedsListing />);

  expect(screen.getByRole('link', { name: 'Guardados' })).toHaveAttribute(
    'href',
    '/clasificados?saved=true',
  );

  mock.query = 'saved=true';
  rerender(<ClassifiedsListing />);

  expect(screen.getByRole('link', { name: 'Ver todos los avisos' })).toHaveAttribute(
    'href',
    '/clasificados',
  );
});
