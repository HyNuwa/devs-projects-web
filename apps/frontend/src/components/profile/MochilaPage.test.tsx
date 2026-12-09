import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { listNotices, saveNotice } from '@/lib/classifieds-client';
import { getStudyHistory } from '@/lib/study-history-client';
import { getMochilaNews, recordMochilaVisit } from '@/lib/mochila-news-client';
import { MochilaPage } from './MochilaPage';
import { getSavedMaterials } from '@/lib/mochila-client';
import { getMyProgress } from '@/lib/progress-client';
import { getMySubmissions } from '@/lib/submissions-client';
import { listEvents } from '@/lib/events-client';
import { setMaterialSaved } from '@/lib/material-viewer-client';
import { getCollections } from '@/lib/material-collections-client';
import { PRIVATE_MATERIALS_CHANGED } from '@/lib/private-materials-events';

vi.mock('@/lib/mochila-news-client', () => ({
  getMochilaNews: vi.fn(),
  recordMochilaVisit: vi.fn(),
  MOCHILA_SUBJECTS_CHANGED: 'private-subjects-changed',
}));
vi.mock('@/lib/material-collections-client', () => ({ getCollections: vi.fn() }));

vi.mock('@/lib/classifieds-client', async (original) => ({
  ...(await original<typeof import('@/lib/classifieds-client')>()),
  listNotices: vi.fn(),
  saveNotice: vi.fn(),
}));
vi.mock('@/lib/study-history-client', () => ({ getStudyHistory: vi.fn() }));
vi.mock('./FollowedSubjects', () => ({ FollowedSubjects: () => <h2>Materias que sigo</h2> }));
vi.mock('@/lib/mochila-client', () => ({ getSavedMaterials: vi.fn() }));
vi.mock('@/lib/progress-client', () => ({ getMyProgress: vi.fn() }));
vi.mock('@/lib/submissions-client', () => ({ getMySubmissions: vi.fn() }));
vi.mock('@/lib/events-client', () => ({
  listEvents: vi.fn(),
  jujuyEntryLabel: () => 'LUN 10 DIC · 18:00',
}));
vi.mock('@/lib/material-viewer-client', () => ({ setMaterialSaved: vi.fn() }));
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
  vi.mocked(listNotices).mockResolvedValue({ items: [], nextOffset: null });
  vi.mocked(saveNotice).mockResolvedValue({ saved: false });
  vi.mocked(getMochilaNews).mockResolvedValue({
    data: [],
    meta: { page: 1, limit: 3, total: 0, totalPages: 0 },
  });
  vi.mocked(recordMochilaVisit).mockResolvedValue({ items: [], total: 0 });
  vi.mocked(getStudyHistory).mockResolvedValue([]);
  vi.mocked(getCollections).mockResolvedValue({
    data: [],
    meta: { page: 1, limit: 6, total: 0, totalPages: 0 },
  });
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
  expect(screen.getByRole('heading', { name: 'Continuar estudiando' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Colecciones' })).toBeInTheDocument();
  expect(
    screen.getByText(
      'Organizá lo guardado por parcial, tema o materia. Solo vos podés ver tus colecciones.',
    ),
  ).toBeInTheDocument();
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

it('warns before collected unsave, preserves data on cancel, refreshes a stale count and confirms explicitly', async () => {
  const material = {
    id: 'saved-1',
    title: 'Parcial con grafos',
    resourceType: 'PARCIAL' as const,
    academicYear: 2026,
    subject: { id: 's1', code: 'ALG', name: 'Álgebra' },
    helpfulCount: 7,
    savedAt: new Date().toISOString(),
  };
  vi.mocked(getSavedMaterials).mockResolvedValue({
    data: [material],
    meta: { page: 1, limit: 6, total: 1, totalPages: 1 },
  });
  const conflict = (collectionCount: number) => ({
    response: { data: { code: 'COLLECTION_CONFIRMATION_REQUIRED', collectionCount } },
  });
  vi.mocked(setMaterialSaved).mockRejectedValueOnce(conflict(2));
  render(<MochilaPage />);
  const trigger = await screen.findByRole('button', {
    name: 'Quitar de Guardados: Parcial con grafos',
  });
  await userEvent.click(trigger);
  expect(await screen.findByRole('dialog', { name: 'Quitar de Guardados' })).toHaveTextContent(
    'También se quita de 2 colecciones',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
  await waitFor(() => expect(trigger).toHaveFocus());
  expect(setMaterialSaved).toHaveBeenCalledTimes(1);
  vi.mocked(setMaterialSaved).mockRejectedValueOnce(conflict(2)).mockRejectedValueOnce(conflict(3));
  await userEvent.click(trigger);
  await userEvent.click(await screen.findByRole('button', { name: 'Confirmar y quitar' }));
  expect(await screen.findByText('También se quita de 3 colecciones')).toBeInTheDocument();
  expect(screen.getByText('Parcial con grafos')).toBeInTheDocument();
  vi.mocked(setMaterialSaved).mockResolvedValueOnce({ isSaved: false, isHelpful: false });
  vi.mocked(getSavedMaterials).mockResolvedValue({
    data: [],
    meta: { page: 1, limit: 6, total: 0, totalPages: 0 },
  });
  await userEvent.click(screen.getByRole('button', { name: 'Confirmar y quitar' }));
  expect(await screen.findByText('Todavía no guardaste materiales')).toBeInTheDocument();
  expect(setMaterialSaved).toHaveBeenLastCalledWith('saved-1', false, 3);
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Guardados' })).toHaveFocus());
});

it('keeps saved paging and clamps an emptied page when collection auto-save or unsave invalidates reads', async () => {
  const material = {
    id: 'saved-1',
    title: 'Parcial con grafos',
    resourceType: 'PARCIAL' as const,
    academicYear: 2026,
    subject: { id: 's1', code: 'ALG', name: 'Álgebra' },
    helpfulCount: 7,
    savedAt: new Date().toISOString(),
  };
  vi.mocked(getSavedMaterials).mockResolvedValueOnce({
    data: [material],
    meta: { page: 1, limit: 6, total: 7, totalPages: 2 },
  });
  render(<MochilaPage />);
  await screen.findByText('Página 1 de 2');
  vi.mocked(getSavedMaterials).mockResolvedValueOnce({
    data: [{ ...material, id: 'saved-2', title: 'Otro apunte' }],
    meta: { page: 2, limit: 6, total: 7, totalPages: 2 },
  });
  await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  await screen.findByText('Página 2 de 2');
  expect(getSavedMaterials).toHaveBeenLastCalledWith(2, 6);
  vi.mocked(getSavedMaterials)
    .mockResolvedValueOnce({ data: [], meta: { page: 2, limit: 6, total: 6, totalPages: 1 } })
    .mockResolvedValueOnce({
      data: [material],
      meta: { page: 1, limit: 6, total: 6, totalPages: 1 },
    });
  act(() => {
    window.dispatchEvent(new Event(PRIVATE_MATERIALS_CHANGED));
  });
  await screen.findByText('Parcial con grafos');
  expect(getSavedMaterials).toHaveBeenLastCalledWith(1, 6);
  expect(screen.queryByText('Página 2 de 2')).not.toBeInTheDocument();
  expect(getMyProgress).toHaveBeenCalledTimes(1);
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

it('shows compact saved rows with actual save time, supported saved tabs and a working material bookmark action', async () => {
  const material = {
    id: 'saved-1',
    title: 'Parcial con grafos',
    resourceType: 'PARCIAL' as const,
    academicYear: 2026,
    subject: { id: 's1', code: 'ALG', name: 'Álgebra' },
    helpfulCount: 7,
    savedAt: new Date().toISOString(),
  };
  vi.mocked(getSavedMaterials).mockResolvedValueOnce({
    data: [material],
    meta: { page: 1, limit: 6, total: 1, totalPages: 1 },
  });
  vi.mocked(setMaterialSaved).mockResolvedValue({ isSaved: false, isHelpful: false });
  render(<MochilaPage />);
  expect(await screen.findByRole('link', { name: 'Parcial con grafos' })).toHaveAttribute(
    'href',
    '/materiales/saved-1',
  );
  expect(screen.getByRole('link', { name: 'Álgebra' })).toHaveAttribute('href', '/materias/ALG');
  expect(screen.getByText('Guardado hoy')).toBeInTheDocument();
  expect(screen.getByText('Ciclo 2026')).toBeInTheDocument();
  expect(screen.getByRole('tab', { name: /Recursos 1/ })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('tab', { name: 'Clasificados' })).toHaveAttribute(
    'aria-selected',
    'false',
  );
  await userEvent.click(
    screen.getByRole('button', { name: 'Quitar de Guardados: Parcial con grafos' }),
  );
  await waitFor(() => expect(setMaterialSaved).toHaveBeenCalledWith('saved-1', false));
  expect(await screen.findByText('Todavía no guardaste materiales')).toBeInTheDocument();
});

it('keeps a failed bookmark removal visible and reports the failure', async () => {
  const material = {
    id: 'saved-1',
    title: 'Parcial con grafos',
    resourceType: 'PARCIAL' as const,
    academicYear: 2026,
    subject: { id: 's1', code: 'ALG', name: 'Álgebra' },
    helpfulCount: 7,
    savedAt: new Date().toISOString(),
  };
  vi.mocked(getSavedMaterials).mockResolvedValue({
    data: [material],
    meta: { page: 1, limit: 6, total: 1, totalPages: 1 },
  });
  vi.mocked(setMaterialSaved).mockRejectedValueOnce(new Error('offline'));
  render(<MochilaPage />);
  await userEvent.click(
    await screen.findByRole('button', { name: 'Quitar de Guardados: Parcial con grafos' }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos quitar el material.');
  expect(screen.getByRole('link', { name: 'Parcial con grafos' })).toBeInTheDocument();
  expect(screen.getByRole('tab', { name: /Recursos 1/ })).toBeInTheDocument();
});

it('opens the full paginated saved view while preserving the supported notice tabs', async () => {
  const material = {
    id: 'saved-1',
    title: 'Parcial con grafos',
    resourceType: 'PARCIAL' as const,
    academicYear: 2026,
    subject: { id: 's1', code: 'ALG', name: 'Álgebra' },
    helpfulCount: 7,
    savedAt: new Date().toISOString(),
  };
  vi.mocked(getSavedMaterials).mockResolvedValueOnce({
    data: [material],
    meta: { page: 1, limit: 6, total: 31, totalPages: 6 },
  });
  vi.mocked(getSavedMaterials).mockResolvedValueOnce({
    data: [material],
    meta: { page: 1, limit: 30, total: 31, totalPages: 2 },
  });
  render(<MochilaPage />);
  await userEvent.click(await screen.findByRole('button', { name: 'Ver los 31' }));
  await waitFor(() => expect(getSavedMaterials).toHaveBeenCalledWith(1, 30));
  expect(await screen.findByText('Página 1 de 2')).toBeInTheDocument();
});

it('includes private subject news and one visit snapshot in Mochila rather than the public profile', async () => {
  render(<MochilaPage />);
  expect(
    await screen.findByRole('heading', { name: 'Novedades de tus materias' }),
  ).toBeInTheDocument();
  await waitFor(() => expect(recordMochilaVisit).toHaveBeenCalledTimes(1));
  expect(getMochilaNews).toHaveBeenCalledWith(1);
});

it('switches real saved-notice tabs with keyboard without inventing totals or changing material saves', async () => {
  render(<MochilaPage />);
  const resources = await screen.findByRole('tab', { name: /Recursos/ });
  resources.focus();
  await userEvent.keyboard('{ArrowRight}');
  const tutoring = screen.getByRole('tab', { name: 'Tutorías' });
  expect(tutoring).toHaveFocus();
  expect(tutoring).toHaveAttribute('aria-selected', 'true');
  await waitFor(() => expect(listNotices).toHaveBeenCalledTimes(1));
  expect(vi.mocked(listNotices).mock.calls[0][0].toString()).toBe(
    'saved=true&tab=tutoring&offset=0',
  );
  expect(await screen.findByText('Todavía no guardaste tutorías')).toBeInTheDocument();
  await userEvent.keyboard('{End}');
  expect(screen.getByRole('tab', { name: 'Clasificados' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await waitFor(() => expect(listNotices).toHaveBeenCalledTimes(2));
  expect(vi.mocked(listNotices).mock.calls[1][0].toString()).toBe('saved=true&tab=items&offset=0');
  await userEvent.keyboard('{Home}');
  expect(resources).toHaveFocus();
  expect(resources).toHaveAttribute('aria-selected', 'true');
  expect(setMaterialSaved).not.toHaveBeenCalled();
  expect(saveNotice).not.toHaveBeenCalled();
});
