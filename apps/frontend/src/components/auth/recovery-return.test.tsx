import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui';
import { ForgotPasswordForm } from './ForgotPasswordForm';
import { ResetPasswordForm } from './ResetPasswordForm';

const mocks = vi.hoisted(() => ({ post: vi.fn(), push: vi.fn(), params: new URLSearchParams() }));
vi.mock('@/lib/api', () => ({ api: { post: mocks.post } }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
  useSearchParams: () => mocks.params,
}));

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  mocks.post.mockResolvedValue({ data: {} });
  mocks.params = new URLSearchParams({ redirect: '/materiales/nuevo?subjectId=sub-1#archivo' });
});

describe('password recovery return', () => {
  it('sends the local destination for the reset email and keeps it on the login link', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <ForgotPasswordForm />
      </ToastProvider>,
    );
    await user.type(screen.getByLabelText('Email'), 'estudiante@example.com');
    await user.click(screen.getByRole('button', { name: 'Enviar instrucciones' }));
    await screen.findByText('Revisá tu email');
    expect(mocks.post).toHaveBeenCalledWith('/auth/forgot-password', {
      email: 'estudiante@example.com',
      redirect: '/materiales/nuevo?subjectId=sub-1#archivo',
    });
    expect(screen.getByRole('link', { name: 'Volver a iniciar sesión' })).toHaveAttribute(
      'href',
      '/auth/login?redirect=%2Fmateriales%2Fnuevo%3FsubjectId%3Dsub-1%23archivo',
    );
  });

  it('returns to login with the destination after resetting the password', async () => {
    mocks.params.set('token', 'reset-test-token');
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <ResetPasswordForm />
      </ToastProvider>,
    );
    await user.type(screen.getByLabelText('Nueva contraseña'), 'Ejemplo-seguro9!');
    await user.type(screen.getByLabelText('Confirmar contraseña'), 'Ejemplo-seguro9!');
    await user.click(screen.getByRole('button', { name: 'Restablecer contraseña' }));
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith(
        '/auth/login?redirect=%2Fmateriales%2Fnuevo%3FsubjectId%3Dsub-1%23archivo',
      ),
    );
  });
});
