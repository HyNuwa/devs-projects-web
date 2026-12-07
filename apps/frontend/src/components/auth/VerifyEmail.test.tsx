import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui';
import { VerifyEmail } from './VerifyEmail';

const mocks = vi.hoisted(() => ({ post: vi.fn(), params: new URLSearchParams() }));
vi.mock('@/lib/api', () => ({ api: { post: mocks.post } }));
vi.mock('next/navigation', () => ({ useSearchParams: () => mocks.params }));

afterEach(cleanup);
beforeEach(() => {
  mocks.post.mockReset();
  mocks.params = new URLSearchParams({ redirect: '/materias/06/resenar' });
});

describe('illustrated email verification', () => {
  it('does not request verification without a token and keeps the intended materia', () => {
    const { container } = render(
      <ToastProvider>
        <VerifyEmail />
      </ToastProvider>,
    );
    expect(
      screen.getByRole('heading', { name: 'Enlace inválido o incompleto' }),
    ).toBeInTheDocument();
    expect(container.querySelector('img')?.getAttribute('src')).toContain('gato-mapa');
    expect(mocks.post).not.toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'Ir a iniciar sesión' })).toHaveAttribute(
      'href',
      '/auth/login?redirect=%2Fmaterias%2F06%2Fresenar',
    );
  });

  it('shows a verified account only after the API succeeds', async () => {
    mocks.params.set('token', 'test-verification-token');
    mocks.post.mockResolvedValue({ data: {} });
    render(
      <ToastProvider>
        <VerifyEmail />
      </ToastProvider>,
    );
    expect(
      await screen.findByRole('heading', { name: 'Email verificado correctamente' }),
    ).toBeInTheDocument();
    expect(mocks.post).toHaveBeenCalledWith('/auth/verify-email', {
      token: 'test-verification-token',
    });
    expect(screen.getByRole('link', { name: 'Explorar materias' })).toHaveAttribute(
      'href',
      '/universidades',
    );
  });

  it('preserves the actual API error and offers a next step', async () => {
    mocks.params.set('token', 'expired-test-token');
    mocks.post.mockRejectedValue({ response: { data: { message: 'El enlace ya se usó.' } } });
    render(
      <ToastProvider>
        <VerifyEmail />
      </ToastProvider>,
    );
    expect(await screen.findByText('El enlace ya se usó.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a iniciar sesión' })).toBeInTheDocument();
  });
});
