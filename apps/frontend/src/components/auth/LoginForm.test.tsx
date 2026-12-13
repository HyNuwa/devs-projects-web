import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/stores/authStore';
import type { User } from '@/types/auth';
import { TOO_MANY_REQUESTS_MESSAGE, tooManyRequests } from '@/test/too-many-requests';
import { LoginForm } from './LoginForm';

const navigation = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  searchParams: new URLSearchParams(),
}));

const appeals = vi.hoisted(() => ({ appeal: vi.fn() }));
vi.mock('@/lib/account-restriction', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/account-restriction')>()),
  appealSuspension: appeals.appeal,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: navigation.push, replace: navigation.replace }),
  useSearchParams: () => navigation.searchParams,
}));

const student: User = {
  id: 'user-1',
  username: 'estudiante',
  email: 'estudiante@example.com',
  role: 'USER',
  displayName: null,
  bio: null,
  avatarUrl: null,
  emailVerified: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('LoginForm', () => {
  const login = vi.fn();
  const checkAuth = vi.fn();

  it('offers no sign-in provider the backend does not support', () => {
    render(<LoginForm />);

    for (const name of ['Google', 'Discord', 'GitHub']) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
    expect(screen.queryByText('O continúa con')).toBeNull();
    expect(
      screen.getAllByRole('button', { name: /Iniciar sesión|Mostrar contraseña/ }),
    ).toHaveLength(2);
  });

  it('keeps the intended contribution when switching auth forms', () => {
    render(<LoginForm />);
    expect(screen.getByRole('link', { name: 'Registrarse' })).toHaveAttribute(
      'href',
      '/auth/register?redirect=%2Fmateriales%2Fingenieria-informatica%3Farchivo%3Dmaterial-2',
    );
    expect(screen.getByRole('link', { name: '¿La olvidaste?' })).toHaveAttribute(
      'href',
      '/auth/forgot-password?redirect=%2Fmateriales%2Fingenieria-informatica%3Farchivo%3Dmaterial-2',
    );
  });

  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    login.mockReset();
    login.mockResolvedValue(undefined);
    navigation.push.mockReset();
    navigation.replace.mockReset();
    navigation.searchParams = new URLSearchParams(
      'redirect=%2Fmateriales%2Fingenieria-informatica%3Farchivo%3Dmaterial-2',
    );
    checkAuth.mockReset();
    checkAuth.mockImplementation(async () =>
      useAuthStore.setState({ user: null, isLoading: false }),
    );
    useAuthStore.setState({ login, checkAuth, user: null, isLoading: true });
  });

  it('returns a session the sign-in page renews to its return path instead of asking for credentials', async () => {
    checkAuth.mockImplementation(async () =>
      useAuthStore.setState({ user: student, isLoading: false }),
    );
    render(<LoginForm />);

    await waitFor(() =>
      expect(navigation.replace).toHaveBeenCalledWith(
        '/materiales/ingenieria-informatica?archivo=material-2',
      ),
    );
  });

  it('ignores a user left in memory when the session check finds the session gone', async () => {
    useAuthStore.setState({ user: student, isLoading: false });
    render(<LoginForm />);

    await waitFor(() => expect(checkAuth).toHaveBeenCalled());
    await act(async () => {});
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeInTheDocument();
  });

  it('keeps the form when the session check finds no session', async () => {
    render(<LoginForm />);

    await waitFor(() => expect(checkAuth).toHaveBeenCalled());
    await act(async () => {});
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeInTheDocument();
  });

  it('holds sign-in until the session check finishes so it cannot race the renewal', async () => {
    let finishCheck = () => {};
    checkAuth.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finishCheck = () => {
            useAuthStore.setState({ user: null, isLoading: false });
            resolve();
          };
        }),
    );
    render(<LoginForm />);

    expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeDisabled();

    await act(async () => finishCheck());

    expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeEnabled();
  });

  it('checks the session once, not again when sign-in navigation drops the return path', async () => {
    const { rerender } = render(<LoginForm />);
    await waitFor(() => expect(checkAuth).toHaveBeenCalledTimes(1));

    useAuthStore.setState({ user: student });
    navigation.searchParams = new URLSearchParams();
    rerender(<LoginForm />);
    await act(async () => {});

    expect(checkAuth).toHaveBeenCalledTimes(1);
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it('navigates once after signing in with credentials', async () => {
    login.mockImplementation(async () => useAuthStore.setState({ user: student }));
    const user = userEvent.setup();
    render(<LoginForm />);
    await waitFor(() => expect(checkAuth).toHaveBeenCalled());

    await user.type(screen.getByLabelText('Email'), 'estudiante@example.com');
    await user.type(screen.getByLabelText('Contraseña'), 'segura');
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    await waitFor(() => expect(navigation.push).toHaveBeenCalledTimes(1));
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it('returns to the same local material preview after a successful sign-in', async () => {
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.type(screen.getByLabelText('Email'), 'estudiante@example.com');
    await user.type(screen.getByLabelText('Contraseña'), 'segura');
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    await waitFor(() =>
      expect(login).toHaveBeenCalledWith({
        email: 'estudiante@example.com',
        password: 'segura',
      }),
    );
    expect(navigation.push).toHaveBeenCalledWith(
      '/materiales/ingenieria-informatica?archivo=material-2',
    );
  });

  it('shows how long to wait after too many attempts', async () => {
    login.mockRejectedValue(tooManyRequests());
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.type(screen.getByLabelText('Email'), 'estudiante@example.com');
    await user.type(screen.getByLabelText('Contraseña'), 'segura');
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(await screen.findByText(TOO_MANY_REQUESTS_MESSAGE)).toBeInTheDocument();
    expect(navigation.push).not.toHaveBeenCalled();
  });

  describe('a suspended account', () => {
    const suspended = (overrides: Record<string, unknown> = {}) => ({
      response: {
        status: 403,
        data: {
          code: 'ACCOUNT_SUSPENDED',
          message: 'Tu cuenta está suspendida',
          reason: 'Publicaste spam en varias materias.',
          until: '2026-10-30T12:00:00.000Z',
          appealable: true,
          appealDeadline: '2026-10-14T12:00:00.000Z',
          appealStatus: null,
          appealAnswer: null,
          ...overrides,
        },
      },
    });

    async function signIn() {
      const user = userEvent.setup();
      render(<LoginForm />);
      await user.type(screen.getByLabelText('Email'), 'fede@example.com');
      await user.type(screen.getByLabelText('Contraseña'), 'segura');
      await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
      return user;
    }

    it('sees why and until when, and can appeal once with its credentials', async () => {
      login.mockRejectedValue(suspended());
      appeals.appeal.mockResolvedValue(undefined);
      const user = await signIn();

      expect(
        await screen.findByRole('heading', { name: 'Tu cuenta está suspendida' }),
      ).toBeInTheDocument();
      expect(screen.getByText(/Publicaste spam en varias materias\./)).toBeInTheDocument();
      expect(screen.getByText(/La suspensión dura hasta el/)).toBeInTheDocument();
      expect(navigation.push).not.toHaveBeenCalled();

      await user.click(screen.getByRole('button', { name: 'Apelar esta suspensión' }));
      expect(screen.getByRole('alert')).toHaveTextContent('Contá por qué apelás');
      expect(appeals.appeal).not.toHaveBeenCalled();

      await user.type(screen.getByLabelText('Por qué apelás'), 'No publiqué nada de eso.');
      await user.click(screen.getByRole('button', { name: 'Apelar esta suspensión' }));

      await waitFor(() =>
        expect(appeals.appeal).toHaveBeenCalledWith({
          email: 'fede@example.com',
          password: 'segura',
          explanation: 'No publiqué nada de eso.',
        }),
      );
      expect(await screen.findByText(/Recibimos tu apelación/)).toBeInTheDocument();
    });

    it('is told how long to wait when appealing too many times', async () => {
      login.mockRejectedValue(suspended());
      appeals.appeal.mockRejectedValue(tooManyRequests());
      const user = await signIn();

      await screen.findByRole('heading', { name: 'Tu cuenta está suspendida' });
      await user.type(screen.getByLabelText('Por qué apelás'), 'No publiqué nada de eso.');
      await user.click(screen.getByRole('button', { name: 'Apelar esta suspensión' }));

      expect(await screen.findByText(TOO_MANY_REQUESTS_MESSAGE)).toBeInTheDocument();
      expect(screen.queryByText(/Recibimos tu apelación/)).not.toBeInTheDocument();
    });

    it('sees how its appeal went instead of the form', async () => {
      login.mockRejectedValue(
        suspended({
          appealable: false,
          appealStatus: 'REJECTED',
          appealAnswer: 'Las publicaciones son spam.',
        }),
      );
      await signIn();

      expect(await screen.findByText(/Tu apelación fue rechazada/)).toBeInTheDocument();
      expect(screen.getByText(/Las publicaciones son spam\./)).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'Apelar esta suspensión' }),
      ).not.toBeInTheDocument();
    });

    it('is told to sign in again to see the reason after being signed out', () => {
      navigation.searchParams = new URLSearchParams('suspendida=1');
      render(<LoginForm />);

      expect(screen.getByRole('status')).toHaveTextContent(
        'Tu cuenta fue suspendida. Ingresá para ver el motivo y apelar.',
      );
    });
  });
});
