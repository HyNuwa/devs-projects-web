import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  user: null as { id: string } | null,
  isLoading: false,
}));

vi.mock('@/lib/api', () => ({ api: { post: mocks.post } }));
vi.mock('@/stores/authStore', () => ({
  useAuthStore: (selector: (state: unknown) => unknown) =>
    selector({ user: mocks.user, isLoading: mocks.isLoading }),
}));

import { TOO_MANY_REQUESTS_MESSAGE, tooManyRequests } from '@/test/too-many-requests';
import { ReportDialog } from './ReportDialog';

afterEach(cleanup);

beforeEach(() => {
  mocks.post.mockReset();
  mocks.post.mockResolvedValue({ data: { status: 'RECEIVED' } });
  mocks.user = { id: 'user-1' };
  mocks.isLoading = false;
});

const renderDialog = (onReported = vi.fn()) =>
  render(
    <ReportDialog
      onReported={onReported}
      returnPath="/materiales/mat-1"
      targetId="mat-1"
      targetType="MATERIAL"
    />,
  );

describe('ReportDialog', () => {
  it('asks visitors to sign in and come back to the same content', () => {
    mocks.user = null;
    renderDialog();

    expect(screen.getByRole('link', { name: 'Iniciá sesión para reportar' })).toHaveAttribute(
      'href',
      expect.stringContaining(encodeURIComponent('/materiales/mat-1')),
    );
    expect(screen.queryByRole('button', { name: 'Reportar' })).not.toBeInTheDocument();
  });

  it('files a reporte with one of the fixed reasons', async () => {
    const user = userEvent.setup();
    const onReported = vi.fn();
    renderDialog(onReported);

    await user.click(screen.getByRole('button', { name: 'Reportar' }));
    const dialog = screen.getByRole('dialog', { name: 'Reportar publicación' });
    expect(dialog).toHaveTextContent('Moderación lo revisa');
    await user.selectOptions(screen.getByLabelText('Motivo'), 'DATOS_PERSONALES');
    await user.click(screen.getByRole('button', { name: 'Enviar reporte' }));

    await waitFor(() =>
      expect(mocks.post).toHaveBeenCalledWith('/reports', {
        targetType: 'MATERIAL',
        targetId: 'mat-1',
        reason: 'DATOS_PERSONALES',
      }),
    );
    expect(onReported).toHaveBeenCalledWith('Gracias. Moderación va a revisarlo.');
  });

  it('shows how long to wait after too many reportes', async () => {
    mocks.post.mockRejectedValue(tooManyRequests());
    const user = userEvent.setup();
    const onReported = vi.fn();
    renderDialog(onReported);

    await user.click(screen.getByRole('button', { name: 'Reportar' }));
    await user.selectOptions(screen.getByLabelText('Motivo'), 'DATOS_PERSONALES');
    await user.click(screen.getByRole('button', { name: 'Enviar reporte' }));

    expect(await screen.findByText(TOO_MANY_REQUESTS_MESSAGE)).toBeInTheDocument();
    expect(onReported).not.toHaveBeenCalled();
  });

  it('requires an explanation for «Otro motivo»', async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByRole('button', { name: 'Reportar' }));
    await user.selectOptions(screen.getByLabelText('Motivo'), 'OTRO');
    await user.click(screen.getByRole('button', { name: 'Enviar reporte' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Explicá el motivo');
    expect(mocks.post).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Explicación'), 'Es publicidad de un curso pago');
    await user.click(screen.getByRole('button', { name: 'Enviar reporte' }));

    await waitFor(() =>
      expect(mocks.post).toHaveBeenCalledWith('/reports', {
        targetType: 'MATERIAL',
        targetId: 'mat-1',
        reason: 'OTRO',
        explanation: 'Es publicidad de un curso pago',
      }),
    );
  });

  it('links to the community rules', async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByRole('button', { name: 'Reportar' }));

    expect(screen.getByRole('link', { name: 'Normas de la comunidad' })).toHaveAttribute(
      'href',
      '/normas',
    );
  });

  it('keeps «No está relacionado con la materia» for content that is not an evento', async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByRole('button', { name: 'Reportar' }));

    expect(
      screen.getByRole('option', { name: 'No está relacionado con la materia' }),
    ).toHaveAttribute('value', 'NO_RELACIONADO');
    expect(
      screen.queryByRole('option', { name: 'No está relacionado con la vida universitaria' }),
    ).not.toBeInTheDocument();
  });

  it('reads «No está relacionado con la vida universitaria» for an evento, with the same reason', async () => {
    const user = userEvent.setup();
    render(<ReportDialog returnPath="/eventos/event-1" targetId="event-1" targetType="EVENT" />);

    await user.click(screen.getByRole('button', { name: 'Reportar' }));
    const option = screen.getByRole('option', {
      name: 'No está relacionado con la vida universitaria',
    });
    expect(option).toHaveAttribute('value', 'NO_RELACIONADO');
    expect(
      screen.queryByRole('option', { name: 'No está relacionado con la materia' }),
    ).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Motivo'), 'NO_RELACIONADO');
    await user.click(screen.getByRole('button', { name: 'Enviar reporte' }));

    await waitFor(() =>
      expect(mocks.post).toHaveBeenCalledWith('/reports', {
        targetType: 'EVENT',
        targetId: 'event-1',
        reason: 'NO_RELACIONADO',
      }),
    );
  });

  it('explains a repeated reporte instead of failing silently', async () => {
    const user = userEvent.setup();
    mocks.post.mockRejectedValue({
      response: { status: 409, data: { message: 'Ya reportaste esta publicación' } },
    });
    renderDialog();

    await user.click(screen.getByRole('button', { name: 'Reportar' }));
    await user.click(screen.getByRole('button', { name: 'Enviar reporte' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Ya reportaste esta publicación');
  });
});
