import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/ui';
import { useAuthStore } from '@/stores/authStore';
import { LoginForm } from './LoginForm';
import { RegisterForm } from './RegisterForm';
import { ResetPasswordForm } from './ResetPasswordForm';

const mocks = vi.hoisted(() => ({ push: vi.fn(), params: new URLSearchParams(), post: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
  useSearchParams: () => mocks.params,
}));
vi.mock('@/lib/api', () => ({ api: { post: mocks.post } }));

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  mocks.params = new URLSearchParams({ token: 'test-reset-token' });
  useAuthStore.setState({ login: vi.fn(), register: vi.fn() });
});

describe('concept access composition', () => {
  it('uses the concept eyebrows and places recovery alongside the password label', () => {
    render(
      <ToastProvider>
        <LoginForm />
      </ToastProvider>,
    );
    expect(screen.getByText('COMUNIDAD ESTUDIANTIL')).toBeInTheDocument();
    const passwordLabel = screen.getByText('Contraseña', { selector: 'label' });
    expect(passwordLabel.parentElement).toContainElement(
      screen.getByRole('link', { name: '¿La olvidaste?' }),
    );
  });

  it('announces an expired session without promising an unsupported saved draft', () => {
    mocks.params.set('expired', '1');
    render(
      <ToastProvider>
        <LoginForm />
      </ToastProvider>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Tu sesión venció');
  });
  it.each([
    ['login', LoginForm, 'Contraseña', 'current-password'],
    ['register', RegisterForm, 'Contraseña', 'new-password'],
    ['reset', ResetPasswordForm, 'Nueva contraseña', 'new-password'],
  ])(
    '%s reveals a password without submitting or losing its value',
    async (_, Form, label, autoComplete) => {
      const user = userEvent.setup();
      render(
        <ToastProvider>
          <Form />
        </ToastProvider>,
      );
      const input = screen.getByLabelText(label);
      await user.type(input, 'Segura123!');
      expect(input).toHaveAttribute('autocomplete', autoComplete);
      const toggle = screen.getByRole('button', { name: 'Mostrar contraseña' });
      expect(toggle).toHaveAttribute('type', 'button');
      await user.click(toggle);
      expect(input).toHaveAttribute('type', 'text');
      expect(input).toHaveValue('Segura123!');
      expect(screen.getByRole('button', { name: 'Ocultar contraseña' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(useAuthStore.getState().login).not.toHaveBeenCalled();
      expect(useAuthStore.getState().register).not.toHaveBeenCalled();
      expect(mocks.post).not.toHaveBeenCalled();
      await user.click(screen.getByRole('button', { name: 'Ocultar contraseña' }));
      expect(input).toHaveAttribute('type', 'password');
    },
  );

  it('shows honest registration steps and all five password requirements', async () => {
    const user = userEvent.setup();
    render(<RegisterForm />);
    expect(screen.getByText('PASO 1 DE 3')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Pasos para participar' })).toBeInTheDocument();
    const requirements = screen.getByRole('list', { name: 'Requisitos de la contraseña' });
    expect(requirements.querySelectorAll('li')).toHaveLength(5);
    await user.type(screen.getByLabelText('Contraseña'), 'Segura123!');
    expect(requirements.querySelectorAll('[data-met="true"]')).toHaveLength(5);
    expect(requirements.querySelectorAll('[data-met="true"] .lucide-check')).toHaveLength(5);
    await user.clear(screen.getByLabelText('Contraseña'));
    expect(requirements.querySelectorAll('[data-met="true"]')).toHaveLength(0);
    expect(screen.getByRole('link', { name: 'normas de la comunidad' })).toHaveAttribute(
      'href',
      '/normas',
    );
    expect(screen.queryByText(/1.200/)).not.toBeInTheDocument();
  });

  it('lets confirmation visibility change independently', async () => {
    const user = userEvent.setup();
    render(<RegisterForm />);
    await user.type(screen.getByLabelText('Confirmar contraseña'), 'Segura123!');
    await user.click(screen.getByRole('button', { name: 'Mostrar confirmación' }));
    expect(screen.getByLabelText('Confirmar contraseña')).toHaveAttribute('type', 'text');
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'password');
  });
});
