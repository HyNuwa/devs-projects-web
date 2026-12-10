import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@/stores/authStore';
import { RegisterForm } from './RegisterForm';

const navigation = vi.hoisted(() => ({ push: vi.fn(), searchParams: new URLSearchParams() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: navigation.push }),
  useSearchParams: () => navigation.searchParams,
}));

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({ register: vi.fn().mockResolvedValue(undefined) });
});

describe('RegisterForm return destination', () => {
  it('offers no sign-up provider the backend does not support, and a Spanish example', () => {
    render(<RegisterForm />);

    for (const name of ['Google', 'Discord', 'GitHub']) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
    expect(screen.queryByText(/regístrate con/i)).toBeNull();
    expect(screen.getByLabelText('Nombre de usuario')).not.toHaveAttribute(
      'placeholder',
      'john_doe',
    );
  });

  it.each([
    '/materiales/nuevo?subjectId=sub-1#archivo',
    'https://untrusted.example',
    '//untrusted.example',
    '/\\untrusted.example',
    '/safe/..//untrusted.example',
  ])('registers and navigates safely from %s', async (redirect) => {
    navigation.searchParams = new URLSearchParams({ redirect });
    const user = userEvent.setup();
    render(<RegisterForm />);
    await user.type(screen.getByLabelText('Nombre de usuario'), 'estudiante');
    await user.type(screen.getByLabelText('Email'), 'estudiante@example.com');
    await user.type(screen.getByLabelText('Contraseña'), 'Ejemplo-seguro9!');
    await user.type(screen.getByLabelText('Confirmar contraseña'), 'Ejemplo-seguro9!');
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    await waitFor(() =>
      expect(navigation.push).toHaveBeenCalledWith(
        redirect.startsWith('/materiales/')
          ? `/onboarding?redirect=${encodeURIComponent(redirect)}`
          : '/onboarding',
      ),
    );
  });

  it('retains the destination when returning to login', () => {
    navigation.searchParams = new URLSearchParams({
      redirect: '/materiales/nuevo?subjectId=sub-1',
    });
    render(<RegisterForm />);
    expect(screen.getByRole('link', { name: 'Iniciar sesión' })).toHaveAttribute(
      'href',
      '/auth/login?redirect=%2Fmateriales%2Fnuevo%3FsubjectId%3Dsub-1',
    );
  });
});
