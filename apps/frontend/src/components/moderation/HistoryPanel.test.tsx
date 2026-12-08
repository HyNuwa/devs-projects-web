import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { HistoryItem } from '@/lib/moderation-client';

const mocks = vi.hoisted(() => ({
  history: vi.fn(),
  user: { id: 'mod-1', role: 'MODERATOR' } as { id: string; role: string } | null,
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/admin',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/lib/moderation-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/moderation-client')>()),
  getModerationHistory: mocks.history,
  getModerationSummary: () =>
    Promise.resolve({ overdueCases: 0, openCases: 0, pendingAppeals: 0, pendingProposals: null }),
}));
vi.mock('@/stores/authStore', () => ({
  useAuthStore: (selector: (state: unknown) => unknown) =>
    selector({ user: mocks.user, isLoading: false }),
}));

import { HistoryPanel } from './HistoryPanel';

const items: HistoryItem[] = [
  {
    id: 'ev-2',
    createdAt: '2026-09-28T17:32:00.000Z',
    action: 'REMOVED',
    actor: { system: false, username: 'max' },
    target: { type: 'MATERIAL', id: 'mat-1', label: 'Parcial 1 escaneado' },
    targetUser: { username: 'tomi.g' },
    caseId: 'case-1',
    reason: 'Datos personales visibles',
  },
  {
    id: 'ev-1',
    createdAt: '2026-09-27T22:40:00.000Z',
    action: 'AUTO_HIDDEN',
    actor: { system: true },
    target: { type: 'COURSE_REVIEW', id: 'rev-1', label: 'Reseña de cursada' },
    targetUser: null,
    caseId: 'case-2',
    reason: '3 reportes en 48 h',
  },
];

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.user = { id: 'mod-1', role: 'MODERATOR' };
  mocks.history.mockResolvedValue({ items, nextCursor: null });
});

describe('HistoryPanel', () => {
  it('uses colored chips instead of plain action text', async () => {
    render(<HistoryPanel />);
    const table = await screen.findByRole('table', { name: 'Historial de moderación' });
    expect(within(table).getByText('Retiro')).toHaveAttribute('data-slot', 'chip');
    expect(within(table).getByText('Retiro')).toHaveClass('text-danger');
  });

  it('keeps server-side period filters when loading more history', async () => {
    const user = userEvent.setup();
    mocks.history.mockResolvedValue({ items, nextCursor: 'ev-1' });
    render(<HistoryPanel />);
    await screen.findByRole('table', { name: 'Historial de moderación' });
    await user.selectOptions(screen.getByLabelText('Período'), '7');
    await waitFor(() =>
      expect(mocks.history).toHaveBeenLastCalledWith({ from: expect.any(String) }),
    );
    const filters = mocks.history.mock.calls.at(-1)?.[0];
    await user.click(await screen.findByRole('button', { name: 'Cargar más' }));
    await waitFor(() =>
      expect(mocks.history).toHaveBeenLastCalledWith({ ...filters, cursor: 'ev-1' }),
    );
    expect(screen.queryByLabelText('Solo usos de «Ver autor»')).not.toBeInTheDocument();
  });

  it('allows admins to filter author revelations without exposing an actor search', async () => {
    mocks.user = { id: 'admin-1', role: 'ADMIN' };
    const user = userEvent.setup();
    render(<HistoryPanel />);
    await user.click(await screen.findByLabelText('Solo usos de «Ver autor»'));
    await waitFor(() =>
      expect(mocks.history).toHaveBeenLastCalledWith({ action: 'AUTHOR_REVEALED' }),
    );
    expect(screen.getByLabelText('Acción')).toHaveValue('AUTHOR_REVEALED');
    expect(screen.queryByPlaceholderText('Buscar contenido o usuario')).not.toBeInTheDocument();
  });
  it('turns away accounts that are not moderators', () => {
    mocks.user = { id: 'user-1', role: 'USER' };
    render(<HistoryPanel />);

    expect(screen.getByText('Esta sección es solo para moderación.')).toBeInTheDocument();
    expect(mocks.history).not.toHaveBeenCalled();
  });

  it('lists who did what, on what, when and why, with automatic actions as «Sistema»', async () => {
    render(<HistoryPanel />);

    const table = await screen.findByRole('table', { name: 'Historial de moderación' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('@max');
    expect(rows[0]).toHaveTextContent('Retiro');
    expect(rows[0]).toHaveTextContent('Parcial 1 escaneado');
    expect(rows[0]).toHaveTextContent('Datos personales visibles');
    expect(rows[1]).toHaveTextContent('Sistema');
    expect(rows[1]).toHaveTextContent('Ocultamiento');
    expect(within(rows[0]).getByRole('link', { name: 'Parcial 1 escaneado' })).toHaveAttribute(
      'href',
      '/admin?caso=case-1',
    );
  });

  it('shows «Autor oculto» when the actor is the hidden author of an anonymous entry', async () => {
    mocks.history.mockResolvedValue({
      items: [
        {
          ...items[1],
          id: 'ev-3',
          action: 'RESUBMITTED',
          actor: { system: false, username: null, hidden: true },
          reason: null,
        },
      ],
      nextCursor: null,
    });
    render(<HistoryPanel />);

    const table = await screen.findByRole('table', { name: 'Historial de moderación' });
    expect(within(table).getAllByRole('row')[1]).toHaveTextContent('Autor oculto');
    expect(table).not.toHaveTextContent('@desconocido');
  });

  it('names a role change and its roles', async () => {
    mocks.history.mockResolvedValue({
      items: [
        {
          ...items[1],
          id: 'ev-role',
          action: 'ROLE_CHANGED',
          target: null,
          targetUser: { username: 'lucia.p' },
          reason: null,
          roleChange: { from: 'USER', to: 'MODERATOR' },
        },
      ],
      nextCursor: null,
    });
    render(<HistoryPanel />);

    const table = await screen.findByRole('table', { name: 'Historial de moderación' });
    const row = within(table).getAllByRole('row')[1];
    expect(row).toHaveTextContent('Cambio de rol');
    expect(row).toHaveTextContent('@lucia.p');
    expect(row).toHaveTextContent('De Estudiante a Moderación');
    expect(row).not.toHaveTextContent('ROLE_CHANGED');
  });

  it('summarizes a lectura del plan, with its result or its error', async () => {
    mocks.user = { id: 'admin-1', role: 'ADMIN' };
    const reading = (id: string, after: Record<string, unknown>): HistoryItem => ({
      ...items[0],
      id,
      action: 'CATALOG_PLAN_READ',
      target: null,
      targetUser: null,
      caseId: null,
      reason: null,
      catalog: { kind: 'CAREER', id: 'c-lf', label: 'Licenciatura en Física', before: null, after },
    });
    mocks.history.mockResolvedValue({
      items: [
        reading('ev-ok', {
          url: 'https://exactas.unsa.edu.ar/lf',
          linked: 'https://exactas.unsa.edu.ar/plan.pdf',
          lines: 42,
          notices: 2,
          error: null,
        }),
        reading('ev-fail', {
          url: 'https://exactas.unsa.edu.ar/lq',
          linked: null,
          lines: 0,
          notices: 0,
          error: 'PLAN_NOT_FOUND',
        }),
        reading('ev-invalid-pdf', { error: 'PLAN_INVALID_PDF' }),
        reading('ev-long-pdf', { error: 'PLAN_TOO_MANY_PAGES' }),
      ],
      nextCursor: null,
    });
    render(<HistoryPanel />);

    const table = await screen.findByRole('table', { name: 'Historial de moderación' });
    const [ok, fail, invalidPdf, longPdf] = within(table).getAllByRole('row').slice(1);
    expect(ok).toHaveTextContent('Lectura del plan');
    expect(ok).toHaveTextContent(
      'Carrera Licenciatura en Física · https://exactas.unsa.edu.ar/lf → https://exactas.unsa.edu.ar/plan.pdf · 42 materias, 2 avisos',
    );
    expect(fail).toHaveTextContent('No encontró el plan');
    expect(invalidPdf).toHaveTextContent('No se pudieron leer las páginas del PDF');
    expect(longPdf).toHaveTextContent('PDF con demasiadas páginas');
    expect(ok).not.toHaveTextContent('CATALOG_PLAN_READ');
  });

  it('is read-only: there are no edit or delete controls', async () => {
    render(<HistoryPanel />);
    await screen.findByRole('table', { name: 'Historial de moderación' });

    expect(
      screen.queryByRole('button', { name: /Editar|Borrar|Eliminar/ }),
    ).not.toBeInTheDocument();
  });

  it('names sanction, appeal and scope actions and prior-review reasons in plain words', async () => {
    const internal = [
      'WARNED',
      'MUTED',
      'SUSPENDED',
      'SANCTION_LIFTED',
      'SUSPENSION_PROPOSED',
      'SUSPENSION_REJECTED',
      'APPEAL_FILED',
      'APPEAL_ACCEPTED',
      'APPEAL_REJECTED',
      'MODERATOR_SCOPE_CHANGED',
    ];
    mocks.history.mockResolvedValue({
      items: [
        ...internal.map((action, index) => ({
          id: `ev-${action}`,
          createdAt: `2026-09-${String(10 + index).padStart(2, '0')}T12:00:00.000Z`,
          action,
          actor: { system: false, username: 'admin' },
          target: null,
          targetUser: { username: 'fede.b' },
          caseId: null,
          reason: 'Insultos a compañeros.',
        })),
        ...[
          'NEW_ACCOUNT',
          'UNVERIFIED_EMAIL',
          'RECENT_REMOVAL',
          'REPEATED_EVENT_REMOVALS',
          'URL_SHORTENER',
        ].map((reason) => ({
          id: `ev-prior-${reason}`,
          createdAt: '2026-09-30T12:00:00.000Z',
          action: 'PRIOR_REVIEW_OPENED',
          actor: { system: true },
          target: { type: 'MATERIAL', id: 'mat-9', label: 'Resumen unidad 1' },
          targetUser: null,
          caseId: 'case-9',
          reason,
        })),
        {
          id: 'ev-resubmitted',
          createdAt: '2026-09-30T13:00:00.000Z',
          action: 'RESUBMITTED',
          actor: { system: true },
          target: { type: 'MATERIAL', id: 'mat-9', label: 'Resumen unidad 1' },
          targetUser: null,
          caseId: 'case-9',
          reason: 'RESUBMITTED',
        },
      ],
      nextCursor: null,
    });
    render(<HistoryPanel />);

    const table = await screen.findByRole('table', { name: 'Historial de moderación' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(16);
    for (const row of rows) {
      expect(row.textContent).not.toMatch(/[A-Z]{2,}_[A-Z_]+|WARNED|MUTED|SUSPENDED/);
    }
    expect(rows[0]).toHaveTextContent('Advertencia');
    expect(rows[4]).toHaveTextContent('Suspensión propuesta');
    expect(rows[10]).toHaveTextContent('Cuenta nueva');
    expect(
      within(screen.getByLabelText('Acción')).getByRole('option', { name: 'Suspensión propuesta' }),
    ).toHaveValue('SUSPENSION_PROPOSED');
  });

  it('keeps a reason a person wrote as it is, even on a prior review', async () => {
    mocks.history.mockResolvedValue({
      items: [
        {
          id: 'ev-free',
          createdAt: '2026-09-30T12:00:00.000Z',
          action: 'REMOVED',
          actor: { system: false, username: 'admin' },
          target: { type: 'MATERIAL', id: 'mat-9', label: 'Resumen unidad 1' },
          targetUser: null,
          caseId: 'case-9',
          reason: 'NEW_ACCOUNT',
        },
      ],
      nextCursor: null,
    });
    render(<HistoryPanel />);

    const table = await screen.findByRole('table', { name: 'Historial de moderación' });
    expect(within(table).getAllByRole('row')[1]).toHaveTextContent('NEW_ACCOUNT');
  });

  it('filters by action', async () => {
    const user = userEvent.setup();
    render(<HistoryPanel />);
    await screen.findByRole('table', { name: 'Historial de moderación' });

    await user.selectOptions(screen.getByLabelText('Acción'), 'REMOVED');

    await waitFor(() => expect(mocks.history).toHaveBeenLastCalledWith({ action: 'REMOVED' }));
  });

  it('loads older records with the cursor', async () => {
    const user = userEvent.setup();
    mocks.history.mockResolvedValueOnce({ items, nextCursor: 'ev-1' });
    mocks.history.mockResolvedValueOnce({
      items: [{ ...items[1], id: 'ev-0', reason: 'Registro viejo' }],
      nextCursor: null,
    });
    render(<HistoryPanel />);

    await user.click(await screen.findByRole('button', { name: 'Cargar más' }));

    expect(await screen.findByText('Registro viejo')).toBeInTheDocument();
    expect(mocks.history).toHaveBeenLastCalledWith({ cursor: 'ev-1' });
    expect(screen.queryByRole('button', { name: 'Cargar más' })).not.toBeInTheDocument();
  });
});
