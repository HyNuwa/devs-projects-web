import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock('@/lib/api', () => ({ api: { get: mocks.get, post: mocks.post } }));
vi.mock('@/components/corrections/MyCorrectionSuggestions', () => ({
  MyCorrectionSuggestions: () => null,
}));

import { MySubmissions } from './MySubmissions';

const subject = { id: 'sub-1', code: 'ED-01', name: 'Estructura de Datos' };
const submissions = [
  {
    type: 'MATERIAL',
    id: 'mat-1',
    title: 'Final sin tachar',
    subject,
    isAnonymous: false,
    status: 'REJECTED',
    reason: 'Tapá los DNI y volvé a enviarlo.',
    statusChangedAt: '2026-09-20T10:00:00.000Z',
    createdAt: '2026-09-18T10:00:00.000Z',
    canResubmit: true,
  },
  {
    type: 'COURSE_REVIEW',
    id: 'rev-1',
    title: 'Reseña de cursada',
    subject,
    isAnonymous: true,
    status: 'REMOVED',
    reason: 'Ataca a una persona.',
    statusChangedAt: '2026-09-25T10:00:00.000Z',
    createdAt: '2026-09-24T10:00:00.000Z',
    canResubmit: false,
  },
  {
    type: 'EXAM_EXPERIENCE',
    id: 'exam-1',
    title: 'Experiencia de final',
    subject,
    isAnonymous: false,
    status: 'HIDDEN',
    reason: null,
    statusChangedAt: '2026-09-27T10:00:00.000Z',
    createdAt: '2026-09-26T10:00:00.000Z',
    canResubmit: false,
  },
  {
    type: 'COURSE_REVIEW',
    id: 'rev-2',
    title: 'Reseña de cursada',
    subject,
    isAnonymous: false,
    status: 'REJECTED',
    reason: 'Contá la cursada sin nombres de compañeros.',
    statusChangedAt: '2026-09-21T10:00:00.000Z',
    createdAt: '2026-09-21T09:00:00.000Z',
    canResubmit: true,
  },
];

afterEach(cleanup);

beforeEach(() => {
  mocks.get.mockReset();
  mocks.post.mockReset();
  mocks.get.mockImplementation(async (url: string) =>
    url === '/me/sanctions' ? { data: [] } : { data: submissions },
  );
  mocks.post.mockResolvedValue({ data: {} });
});

const item = async (name: RegExp) => {
  const heading = await screen.findByRole('heading', { name });
  return heading.closest('li') as HTMLElement;
};

describe('MySubmissions', () => {
  it('keeps contribution types in one keyboard-accessible horizontal scroll row', async () => {
    render(<MySubmissions />);
    await item(/Final sin tachar/);
    const tabs = screen.getByRole('region', { name: 'Tipo de aporte' });
    expect(tabs).toHaveClass('overflow-x-auto', 'flex-nowrap', 'min-w-0');
    expect(tabs.closest('section')).toHaveClass('min-w-0');
    expect(tabs).toHaveAttribute('tabindex', '0');
    expect(within(tabs).getByRole('button', { name: 'Materiales 1' })).toHaveClass(
      'shrink-0',
      'min-h-11',
    );
  });
  it('shows count tiles and a real view action with icon and dated subject metadata', async () => {
    mocks.get.mockImplementation(async (url: string) => ({
      data:
        url === '/me/submissions'
          ? [{ ...submissions[0], status: 'PUBLISHED', canResubmit: false }]
          : [],
    }));
    render(<MySubmissions />);
    const row = await item(/Final sin tachar/);
    expect(screen.getByRole('button', { name: 'Publicado 1' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(within(row).getByRole('link', { name: 'Ver' })).toHaveAttribute(
      'href',
      '/materiales/mat-1',
    );
    expect(row.querySelector('[data-submission-icon]')).toBeInTheDocument();
    expect(row).toHaveTextContent(/Estructura de Datos ·/);
    expect(within(row).queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument();
  });
  it('filters by real status and type counts without losing moderation controls', async () => {
    const user = userEvent.setup();
    render(<MySubmissions />);
    await screen.findByRole('heading', { name: 'Final sin tachar' });
    await user.click(screen.getByRole('button', { name: 'No aprobado 2' }));
    expect(screen.queryByRole('heading', { name: /Experiencia de final/ })).not.toBeInTheDocument();
    expect(screen.getByText('Tapá los DNI y volvé a enviarlo.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Materiales 1' }));
    expect(screen.queryByRole('heading', { name: /Reseña de cursada/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reenviar a revisión' })).toBeInTheDocument();
  });
  it('retains the historical submissions anchor', async () => {
    render(<MySubmissions />);

    const heading = screen.getByRole('heading', { level: 2, name: 'Publicaciones' });
    expect(heading.closest('section')).toHaveAttribute('id', 'mis-envios');
    await waitFor(() => expect(mocks.get).toHaveBeenCalledWith('/me/submissions'));
  });

  it('shows each contribution with its status, the moderation reason and the date', async () => {
    render(<MySubmissions />);

    const removed = await item(/Reseña de cursada · anónima/);
    expect(within(removed).getByText('Retirado')).toBeInTheDocument();
    expect(removed).toHaveTextContent('Ataca a una persona.');
    expect(removed).toHaveTextContent(/25 de sept\.? de 2026/);
  });

  it('explains that hidden content is temporary', async () => {
    render(<MySubmissions />);

    const hidden = await item(/Experiencia de final/);
    expect(within(hidden).getByText('Oculto mientras se revisa')).toBeInTheDocument();
    expect(hidden).toHaveTextContent('Es temporal');
  });

  it('resubmits a rejected material with a corrected file', async () => {
    const user = userEvent.setup();
    render(<MySubmissions />);

    const rejected = await item(/Final sin tachar/);
    const file = new File(['%PDF'], 'final.pdf', { type: 'application/pdf' });
    await user.upload(within(rejected).getByLabelText('Archivo corregido (opcional)'), file);
    await user.click(within(rejected).getByRole('button', { name: 'Reenviar a revisión' }));

    await waitFor(() =>
      expect(mocks.post).toHaveBeenCalledWith(
        '/me/submissions/MATERIAL/mat-1/resubmit',
        expect.any(FormData),
      ),
    );
    const body = mocks.post.mock.calls[0][1] as FormData;
    expect(body.get('file')).toBe(file);
    await waitFor(() =>
      expect(mocks.get.mock.calls.filter(([url]) => url === '/me/submissions')).toHaveLength(2),
    );
  });

  it('sends a rejected reseña to its edit form to correct and resubmit it', async () => {
    render(<MySubmissions />);

    const rejected = (await screen.findAllByRole('heading', { name: 'Reseña de cursada' }))
      .map((heading) => heading.closest('li') as HTMLElement)
      .find((entry) => entry.textContent?.includes('Rechazado'))!;

    expect(within(rejected).getByRole('link', { name: 'Editar y reenviar' })).toHaveAttribute(
      'href',
      '/materias/ED-01/resenar?editar=rev-2',
    );
  });

  describe('eventos', () => {
    const evento = (overrides: Record<string, unknown> = {}) => ({
      type: 'EVENT',
      id: 'ev-1',
      title: 'Taller de Git',
      subject: null,
      isAnonymous: false,
      status: 'PUBLISHED',
      reason: null,
      statusChangedAt: '2026-09-20T10:00:00.000Z',
      createdAt: '2026-09-18T10:00:00.000Z',
      canResubmit: false,
      retiro: null,
      event: { firstUpcomingAt: '2026-12-05T20:30:00.000Z', interestCount: 3 },
      ...overrides,
    });

    const serveEvento = (overrides: Record<string, unknown> = {}) =>
      mocks.get.mockImplementation(async (url: string) =>
        url === '/me/sanctions' ? { data: [] } : { data: [evento(overrides)] },
      );

    it('shows an evento with its first upcoming fecha on the Jujuy clock, its Me interesa count and an edit link', async () => {
      serveEvento();
      render(<MySubmissions />);

      const row = await item(/Taller de Git/);
      expect(row).toHaveTextContent('Evento');
      expect(within(row).getByText('Publicado')).toBeInTheDocument();
      expect(row).toHaveTextContent(/Próxima fecha: sáb\.? 5 dic\.? · 17:30/);
      expect(row).toHaveTextContent('3 interesados');
      expect(within(row).getByRole('link', { name: 'Ver' })).toHaveAttribute(
        'href',
        '/eventos/ev-1',
      );
      expect(within(row).getByRole('link', { name: 'Editar' })).toHaveAttribute(
        'href',
        '/eventos/ev-1/editar',
      );
    });

    it('says «Ya pasó» when no fecha is upcoming', async () => {
      serveEvento({ event: { firstUpcomingAt: null, interestCount: 1 } });
      render(<MySubmissions />);

      const row = await item(/Taller de Git/);
      expect(row).toHaveTextContent('Ya pasó');
      expect(row).not.toHaveTextContent('Próxima fecha');
      expect(row).toHaveTextContent('1 interesado');
      expect(row).not.toHaveTextContent('1 interesados');
    });

    it('«Evento waiting for review»: En revisión previa with the reason, and an edit link', async () => {
      serveEvento({ status: 'PENDING_REVIEW', reason: 'URL_SHORTENER' });
      render(<MySubmissions />);

      const row = await item(/Taller de Git/);
      expect(within(row).getByText('En revisión previa')).toBeInTheDocument();
      expect(row).toHaveTextContent(/El evento tiene un link acortado \(como bit\.ly\)/);
      expect(row).not.toHaveTextContent('URL_SHORTENER');
      expect(within(row).getByRole('link', { name: 'Editar' })).toHaveAttribute(
        'href',
        '/eventos/ev-1/editar',
      );
    });

    it('«Resubmitted evento»: En revisión previa with a reason saying it was sent again', async () => {
      serveEvento({ status: 'PENDING_REVIEW', reason: 'RESUBMITTED' });
      render(<MySubmissions />);

      const row = await item(/Taller de Git/);
      expect(within(row).getByText('En revisión previa')).toBeInTheDocument();
      expect(row).toHaveTextContent(
        'Por qué: Lo reenviaste: moderación lo revisa de nuevo antes de publicarlo.',
      );
      expect(row).not.toHaveTextContent('RESUBMITTED');
      expect(within(row).getByRole('link', { name: 'Editar' })).toHaveAttribute(
        'href',
        '/eventos/ev-1/editar',
      );
    });

    it('shows a rechazado evento with its reason and an edit link to correct and resubmit it', async () => {
      serveEvento({ status: 'REJECTED', reason: 'El enlace acortado no lleva a la inscripción.' });
      render(<MySubmissions />);

      const row = await item(/Taller de Git/);
      expect(within(row).getByText('Rechazado')).toBeInTheDocument();
      expect(row).toHaveTextContent('El enlace acortado no lleva a la inscripción.');
      expect(row).toHaveTextContent(
        'No se publicó. Podés corregirlo: al guardar los cambios vuelve a revisión previa.',
      );
      expect(within(row).getByRole('link', { name: 'Editar y reenviar' })).toHaveAttribute(
        'href',
        '/eventos/ev-1/editar',
      );
      expect(within(row).getAllByRole('link', { name: /Editar/ })).toHaveLength(1);
    });

    it('offers no edit link for a retirado evento', async () => {
      serveEvento({ status: 'REMOVED', reason: 'Es publicidad de un negocio.' });
      render(<MySubmissions />);

      const row = await item(/Taller de Git/);
      expect(within(row).getByText('Retirado')).toBeInTheDocument();
      expect(within(row).queryByRole('link', { name: /Editar/ })).not.toBeInTheDocument();
    });
  });

  it('shows an empty state with a way to contribute', async () => {
    mocks.get.mockImplementation(async (url: string) =>
      url === '/me/sanctions' ? { data: [] } : { data: [] },
    );
    render(<MySubmissions />);

    expect(await screen.findByText('Todavía no compartiste nada.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Subir material' })).toHaveAttribute(
      'href',
      '/materiales/nuevo',
    );
  });
});
