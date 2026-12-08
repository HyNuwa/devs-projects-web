import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MochilaPage } from './MochilaPage';
import { getSavedMaterials } from '@/lib/mochila-client';
import { getMyProgress } from '@/lib/progress-client';
import { getMySubmissions } from '@/lib/submissions-client';
import { listEvents } from '@/lib/events-client';

vi.mock('@/lib/mochila-client', () => ({ getSavedMaterials: vi.fn() }));
vi.mock('@/lib/progress-client', () => ({ getMyProgress: vi.fn() }));
vi.mock('@/lib/submissions-client', () => ({ getMySubmissions: vi.fn() }));
vi.mock('@/lib/events-client', () => ({
  listEvents: vi.fn(),
  jujuyEntryLabel: () => 'LUN 10 DIC · 18:00',
}));
vi.mock('@/components/auth/AuthGuard', () => ({
  AuthGuard: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('@/stores/authStore', () => ({
  useAuthStore: (select: (state: unknown) => unknown) =>
    select({ user: { id: 'u1', username: 'max', displayName: 'Max' } }),
}));

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getSavedMaterials).mockResolvedValue({
    data: [],
    meta: { page: 1, limit: 6, total: 0, totalPages: 0 },
  });
  vi.mocked(getMyProgress).mockResolvedValue({ level: 3, levelName: 'Curioso' } as Awaited<
    ReturnType<typeof getMyProgress>
  >);
  vi.mocked(getMySubmissions).mockResolvedValue([]);
  vi.mocked(listEvents).mockResolvedValue({ items: [], nextCursor: null });
});

it('keeps Mochila first, profile public and real private summaries separate', async () => {
  render(<MochilaPage />);
  expect(await screen.findByText('Nv. 3 · Curioso')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Buenas, Max');
  expect(screen.getByText('Tu mochila es privada: solo la ves vos')).toBeInTheDocument();
  const tabs = screen.getByRole('navigation', { name: 'Mi espacio' });
  expect(tabs.querySelector('a')).toHaveAttribute('href', '/mi-espacio/mochila');
  expect(screen.getByRole('link', { name: 'Mi perfil' })).toHaveAttribute('href', '/usuarios/max');
  expect(screen.getByText(/0 materiales guardados/)).toBeInTheDocument();
  expect(listEvents).toHaveBeenCalledWith(new URLSearchParams({ interested: 'true' }));
  expect(document.querySelector('img[src*="hero-mochila-abierta"]')).toBeInTheDocument();
  expect(screen.getByText('Todavía no guardaste materiales')).toBeInTheDocument();
  expect(screen.queryByText(/Plan 2023|puntos|aprobado/i)).not.toBeInTheDocument();
});

it('shows only the three newest submissions with publication statuses and an existing management link', async () => {
  vi.mocked(getMySubmissions).mockResolvedValue(
    [1, 4, 2, 3].map((n) => ({
      id: String(n),
      title: `Material ${n}`,
      createdAt: `2026-12-0${n}T12:00:00Z`,
      status: n === 4 ? 'PENDING_REVIEW' : 'PUBLISHED',
      type: 'MATERIAL',
    })) as Awaited<ReturnType<typeof getMySubmissions>>,
  );
  render(<MochilaPage />);
  await screen.findByText('Material 4');
  expect(screen.queryByText('Material 1')).not.toBeInTheDocument();
  expect(screen.getByText('En revisión previa')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ver Mis aportes' })).toHaveAttribute(
    'href',
    '/mi-espacio/aportes',
  );
});

it('does not turn a failed saved-material read into zero and can retry it independently', async () => {
  vi.mocked(getSavedMaterials).mockRejectedValueOnce(new Error('offline'));
  render(<MochilaPage />);
  expect(await screen.findByText('No pudimos cargar Guardados.')).toBeInTheDocument();
  expect(screen.queryByText('0 materiales guardados')).not.toBeInTheDocument();
  expect(screen.getByText('Nv. 3 · Curioso')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Reintentar Guardados' }));
  await screen.findByText('Todavía no guardaste materiales');
  await waitFor(() => expect(getSavedMaterials).toHaveBeenCalledTimes(2));
});
