import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { ProfilePage } from './ProfilePage';

const mocks = vi.hoisted(() => ({ checkAuth: vi.fn(), toast: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: mocks.replace }) }));
const user = {
  id: '1',
  username: 'max',
  displayName: 'Max',
  bio: null,
  avatarUrl: null,
  email: 'max@example.test',
  role: 'USER',
  emailVerified: true,
  createdAt: '2026-01-01T12:00:00Z',
};
vi.mock('@/stores/authStore', () => ({
  useAuthStore: (select: (value: unknown) => unknown) =>
    select({ user, checkAuth: mocks.checkAuth }),
}));
vi.mock('@/components/auth/AuthGuard', () => ({
  AuthGuard: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('@/components/ui', async (original) => ({
  ...(await original<typeof import('@/components/ui')>()),
  useToast: () => ({ addToast: mocks.toast }),
}));
vi.mock('@/lib/api', () => ({ api: { patch: vi.fn(), post: vi.fn() } }));
vi.mock('./PublicProfileEditor', () => ({
  PublicProfileEditor: () => <h2>Opciones de apariencia</h2>,
}));
vi.mock('./MyCareers', () => ({ MyCareers: () => <h2>Mis carreras privadas</h2> }));
vi.mock('./MyCareerRequests', () => ({ MyCareerRequests: () => <h2>Solicitudes de carrera</h2> }));
afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.patch).mockResolvedValue({ data: {} });
});

it('groups only supported settings and keeps customization out of unrelated sections', async () => {
  const actor = userEvent.setup();
  render(<ProfilePage />);
  expect(screen.getByRole('heading', { level: 1, name: 'Configuración' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Opciones de apariencia' })).not.toBeInTheDocument();
  await actor.click(screen.getByRole('button', { name: 'Perfil público' }));
  expect(screen.getByRole('heading', { name: 'Opciones de apariencia' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Datos de tu cuenta' })).not.toBeInTheDocument();
  await actor.click(screen.getByRole('button', { name: 'Lo que estudio' }));
  expect(screen.getByRole('heading', { name: 'Mis carreras privadas' })).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: /Privacidad|Notificaciones|Sesiones|Eliminar mi cuenta/ }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Ver Mis aportes/ })).toHaveAttribute(
    'href',
    '/mi-espacio/aportes',
  );
});

it('preserves saving account details through the existing API', async () => {
  const actor = userEvent.setup();
  render(<ProfilePage />);
  await actor.click(screen.getByRole('button', { name: 'Editar perfil' }));
  await actor.clear(screen.getByRole('textbox', { name: 'Nombre visible' }));
  await actor.type(screen.getByRole('textbox', { name: 'Nombre visible' }), 'Max Estudiante');
  await actor.click(screen.getByRole('button', { name: 'Guardar cambios' }));
  await waitFor(() =>
    expect(api.patch).toHaveBeenCalledWith('/users/me', {
      displayName: 'Max Estudiante',
      bio: null,
    }),
  );
  expect(mocks.checkAuth).toHaveBeenCalled();
});

it('redirects the historical submissions anchor to its dedicated private page', async () => {
  window.history.replaceState(null, '', '/profile/me#mis-envios');
  render(<ProfilePage />);
  await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/mi-espacio/aportes'));
});

it('opens academic settings when returning from onboarding', async () => {
  window.history.replaceState(null, '', '/mi-espacio/configuracion#mi-carrera');
  render(<ProfilePage />);
  expect(await screen.findByRole('heading', { name: 'Mis carreras privadas' })).toBeInTheDocument();
});
