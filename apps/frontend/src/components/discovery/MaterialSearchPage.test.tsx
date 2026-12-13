import { fiUnju } from '@/test/institutions';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '@/lib/api';
import { getGroupedSuggestions, getMaterialDiscovery } from '@/lib/discovery-client';
import type { GroupedDiscoverySuggestions } from '@/types/discovery';
import type { Material, Paginated } from '@/types/material';
import { MaterialSearchPage } from './MaterialSearchPage';

const navigation = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  searchParams: new URLSearchParams(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: navigation.push, replace: navigation.replace }),
  useSearchParams: () => navigation.searchParams,
}));

vi.mock('./MaterialPreviewDialog', () => ({
  MaterialPreviewDialog: ({
    file,
    onRequestClose,
  }: {
    file: { title: string };
    onRequestClose: () => void;
  }) => (
    <div role="dialog" aria-label={file.title}>
      <button onClick={onRequestClose}>Cerrar vista previa</button>
    </div>
  ),
}));

vi.mock('@/lib/discovery-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/discovery-client')>();

  return {
    ...actual,
    getGroupedSuggestions: vi.fn(),
    getMaterialDiscovery: vi.fn(),
  };
});

const subjectId = '20000000-0000-4000-8000-000000000001';

// Optional catalog/context reads must never reach a developer's local API during unit tests.
vi.mock('@/lib/api', () => ({
  api: {
    get: vi.fn((path: string) =>
      Promise.resolve({ data: path === '/professors' ? { data: [] } : [] }),
    ),
  },
}));

afterEach(cleanup);

function material(overrides: Partial<Material> = {}): Material {
  return {
    id: 'material-1',
    title: 'Parcial resuelto de complejidad',
    description: null,
    fileUrl: 'https://example.test/material-1.pdf',
    fileType: 'application/pdf',
    fileSize: '1200000',
    thumbnailUrl: null,
    authorId: 'author-1',
    subjectId,
    resourceType: 'PARCIAL',
    academicYear: 2026,
    professorId: null,
    shift: null,
    downloadCount: 0,
    avgRating: '4.50',
    ratingCount: 2,
    createdAt: '2026-08-30T12:00:00.000Z',
    updatedAt: '2026-08-30T12:00:00.000Z',
    author: { id: 'author-1', username: 'luciana', displayName: null, avatarUrl: null },
    subject: { id: subjectId, name: 'Álgebra I', code: 'ALG-01' },
    professor: null,
    helpfulCount: 12,
    commentCount: 1,
    starSummary: { average: '4.50', count: 2 },
    commentSummary: { count: 1 },
    preview: {
      capability: 'PDF',
      url: 'https://example.test/material-1.pdf',
      canPreview: true,
      downloadUrl: 'https://example.test/material-1.pdf',
      fallback: { reason: 'UNAVAILABLE', downloadUrl: 'https://example.test/material-1.pdf' },
    },
    ...overrides,
  };
}

function materialPage(data: Material[], page = 1): Paginated<Material> {
  const limit = 10;
  const total = data.length > 0 ? (page - 1) * limit + data.length : 0;
  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

function suggestions(subjects: GroupedDiscoverySuggestions['subjects'] = []) {
  return { subjects, materials: [] } satisfies GroupedDiscoverySuggestions;
}

describe('MaterialSearchPage', () => {
  beforeEach(() => {
    navigation.push.mockReset();
    navigation.replace.mockReset();
    navigation.searchParams = new URLSearchParams();
    vi.mocked(getGroupedSuggestions).mockReset();
    vi.mocked(getMaterialDiscovery).mockReset();
  });

  it('promotes only an exact materia match and scopes its resource request', async () => {
    navigation.searchParams = new URLSearchParams(`q=%C3%81lgebra%20I&subjectId=${subjectId}`);
    vi.mocked(getGroupedSuggestions).mockResolvedValue(
      suggestions([
        { kind: 'SUBJECT', id: subjectId, name: 'Álgebra I', code: 'ALG-01', faculty: fiUnju },
      ]),
    );
    vi.mocked(getMaterialDiscovery).mockResolvedValue(materialPage([material()]));

    render(<MaterialSearchPage />);

    expect(await screen.findByRole('heading', { name: 'Álgebra I' })).toBeInTheDocument();
    expect(screen.getByText(/FI \(UNJU\) · Código ALG-01/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /resultados para/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /buscar en todas las materias/i })).toHaveAttribute(
      'href',
      '/buscar?q=%C3%81lgebra+I&scope=all',
    );
    expect(getMaterialDiscovery).toHaveBeenCalledWith({
      subjectId,
      sort: 'RELEVANCE',
      page: 1,
      limit: 10,
    });
  });

  it('keeps a generic search global and preserves URL-backed filters and paging', async () => {
    navigation.searchParams = new URLSearchParams('q=grafos&resourceType=FINAL&sort=RECENT&page=2');
    vi.mocked(getGroupedSuggestions).mockResolvedValue(suggestions());
    vi.mocked(getMaterialDiscovery).mockResolvedValue(
      materialPage([material({ resourceType: 'FINAL' })], 2),
    );

    render(<MaterialSearchPage />);

    expect(
      await screen.findByRole('heading', { name: 'Resultados para “grafos”' }),
    ).toBeInTheDocument();
    expect(getMaterialDiscovery).toHaveBeenCalledWith({
      search: 'grafos',
      resourceType: 'FINAL',
      sort: 'RECENT',
      page: 2,
      limit: 10,
    });
    expect(screen.getByRole('button', { name: 'Quitar filtro Tipo: Final' })).toBeInTheDocument();
  });

  it('applies a picked Materia in scope=all without promoting an exact text match', async () => {
    const selectedSubject = {
      id: '20000000-0000-4000-8000-000000000002',
      name: 'Geometría',
      code: 'GEO-01',
    };
    vi.mocked(api.get).mockResolvedValueOnce({ data: [selectedSubject] });
    navigation.searchParams = new URLSearchParams('q=ALG-01&scope=all');
    vi.mocked(getGroupedSuggestions).mockResolvedValue(
      suggestions([
        { kind: 'SUBJECT', id: subjectId, name: 'Álgebra I', code: 'ALG-01', faculty: fiUnju },
      ]),
    );
    vi.mocked(getMaterialDiscovery).mockResolvedValue(materialPage([material()]));

    const view = render(<MaterialSearchPage />);
    await screen.findByRole('option', { name: 'Materia: Geometría' });
    fireEvent.change(screen.getByRole('combobox', { name: 'Materia' }), {
      target: { value: selectedSubject.id },
    });
    const href = `/buscar?q=ALG-01&subjectId=${selectedSubject.id}&scope=all`;
    expect(navigation.push).toHaveBeenLastCalledWith(href);
    navigation.searchParams = new URL(href, 'http://localhost').searchParams;
    view.rerender(<MaterialSearchPage />);

    expect(
      await screen.findByRole('button', { name: 'Quitar filtro Materia' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Resultados para “ALG-01”' }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(getMaterialDiscovery).toHaveBeenLastCalledWith({
        search: 'ALG-01',
        subjectId: selectedSubject.id,
        sort: 'RELEVANCE',
        page: 1,
        limit: 10,
      });
    });
  });

  it('replaces an out-of-range page with the last page without dropping query parameters', async () => {
    const query = 'q=grafos&resourceType=FINAL&sort=RECENT&facultad=todas&ref=a&ref=b';
    navigation.searchParams = new URLSearchParams(`${query}&page=999`);
    vi.mocked(getGroupedSuggestions).mockResolvedValue(suggestions());
    const lastPage = materialPage([material({ resourceType: 'FINAL' })], 2);
    vi.mocked(getMaterialDiscovery)
      .mockResolvedValueOnce({ data: [], meta: { ...lastPage.meta, page: 999 } })
      .mockResolvedValueOnce(lastPage);

    const view = render(<MaterialSearchPage />);

    await waitFor(() => {
      expect(navigation.replace).toHaveBeenCalledWith(`/buscar?${query}&page=2`, {
        scroll: false,
      });
    });
    expect(screen.queryByText('No hay resultados con estos filtros')).not.toBeInTheDocument();

    navigation.searchParams = new URLSearchParams(`${query}&page=2`);
    view.rerender(<MaterialSearchPage />);

    expect(await screen.findByText('Página 2 de 2')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Anterior' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Parcial resuelto de complejidad' }),
    ).toBeInTheDocument();
    expect(navigation.replace).toHaveBeenCalledTimes(1);
  });

  it('omits the page when the only valid page is the first and keeps an open preview', async () => {
    navigation.searchParams = new URLSearchParams('q=grafos&page=999&archivo=material-1');
    vi.mocked(getGroupedSuggestions).mockResolvedValue(suggestions());
    vi.mocked(getMaterialDiscovery).mockResolvedValueOnce({
      data: [],
      meta: { ...materialPage([material()]).meta, page: 999 },
    });

    render(<MaterialSearchPage />);

    await waitFor(() => {
      expect(navigation.replace).toHaveBeenCalledWith('/buscar?q=grafos&archivo=material-1', {
        scroll: false,
      });
    });
  });

  it('keeps the no-matches state when there is no valid page', async () => {
    navigation.searchParams = new URLSearchParams('q=sin-resultados&page=999');
    vi.mocked(getGroupedSuggestions).mockResolvedValue(suggestions());
    vi.mocked(getMaterialDiscovery).mockResolvedValueOnce(materialPage([], 999));

    render(<MaterialSearchPage />);

    expect(
      await screen.findByRole('heading', { name: 'No encontramos coincidencias' }),
    ).toBeInTheDocument();
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it('renders compact comparison evidence without a public moderation badge', async () => {
    navigation.searchParams = new URLSearchParams('q=estructuras');
    vi.mocked(getGroupedSuggestions).mockResolvedValue(suggestions());
    vi.mocked(getMaterialDiscovery).mockResolvedValue(materialPage([material()]));

    render(<MaterialSearchPage />);

    expect(await screen.findByText('Parcial resuelto de complejidad')).toBeInTheDocument();
    expect(screen.getAllByText('Parcial').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Álgebra I').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Ciclo lectivo').length).toBeGreaterThan(0);
    expect(screen.getByText('2026')).toBeInTheDocument();
    expect(screen.getAllByText('Profesor').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Turno').length).toBeGreaterThan(0);
    expect(screen.getAllByText('No informado')).toHaveLength(2);
    expect(screen.getAllByLabelText('12 dijeron “Me sirvió”').length).toBeGreaterThan(0);
    expect(
      screen.getByLabelText('4,5 de 5 estrellas a partir de 2 valoraciones'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Vista previa de Parcial resuelto de complejidad' }),
    ).toHaveAttribute('href', '/buscar?q=estructuras&archivo=material-1');
    expect(screen.queryByText(/revisado/i)).not.toBeInTheDocument();
  });

  it('applies compact filters immediately while preserving the query, sort and faculty', async () => {
    navigation.searchParams = new URLSearchParams(
      `q=grafos&facultad=${subjectId}&sort=RECENT&page=2`,
    );
    vi.mocked(getGroupedSuggestions).mockResolvedValue(suggestions());
    vi.mocked(getMaterialDiscovery).mockResolvedValue(materialPage([material()], 2));
    render(<MaterialSearchPage />);
    await screen.findByRole('heading', { name: 'Parcial resuelto de complejidad' });
    fireEvent.change(screen.getByRole('combobox', { name: 'Tipo de recurso' }), {
      target: { value: 'FINAL' },
    });
    expect(navigation.push).toHaveBeenLastCalledWith(
      `/buscar?q=grafos&resourceType=FINAL&sort=RECENT&facultad=${subjectId}`,
    );
    expect(screen.queryByRole('button', { name: 'Aplicar filtros' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Recientes' })).not.toBeInTheDocument();
  });

  it('finds and applies a professor beyond the first 100 without dropping other filters', async () => {
    const professor = { id: '20000000-0000-4000-8000-000000000101', name: 'Zoe Navarro' };
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      id: String(index),
      name: `Ana ${index}`,
    }));
    vi.mocked(api.get).mockImplementation(async (path, config) => ({
      data:
        path === '/professors'
          ? { data: config?.params?.search === 'navarro' ? [professor] : firstPage }
          : [],
    }));
    navigation.searchParams = new URLSearchParams('q=grafos&resourceType=FINAL&page=2');
    vi.mocked(getGroupedSuggestions).mockResolvedValue(suggestions());
    vi.mocked(getMaterialDiscovery).mockResolvedValue(materialPage([material()], 2));

    render(<MaterialSearchPage />);
    await screen.findByRole('heading', { name: 'Parcial resuelto de complejidad' });
    const input = screen.getByRole('combobox', { name: /^Profesor/ });
    const filters = within(screen.getByRole('region', { name: 'Filtros de materiales' }));
    expect(filters.getAllByRole('combobox')).toEqual([
      screen.getByRole('combobox', { name: 'Materia' }),
      screen.getByRole('combobox', { name: 'Tipo de recurso' }),
      input,
      screen.getByRole('combobox', { name: 'Ciclo lectivo' }),
      screen.getByRole('combobox', { name: 'Ordenar por' }),
    ]);
    expect(input).toHaveAttribute('placeholder', 'Buscá un profesor…');
    expect(screen.queryByRole('option', { name: /Zoe Navarro/ })).not.toBeInTheDocument();
    fireEvent.change(input, { target: { value: 'navarro' } });
    expect(await screen.findByRole('option', { name: 'Zoe Navarro' })).toBeInTheDocument();
    expect(navigation.push).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(navigation.push).toHaveBeenLastCalledWith(
      `/buscar?q=grafos&resourceType=FINAL&professorId=${professor.id}`,
    );
  });

  it('keeps the applied professor and input focus while replacing the search text', async () => {
    const professor = { id: '20000000-0000-4000-8000-000000000101', name: 'Zoe Navarro' };
    navigation.searchParams = new URLSearchParams(`q=grafos&professorId=${professor.id}`);
    vi.mocked(api.get).mockImplementation(async (path) => ({
      data: path === `/professors/${professor.id}` ? professor : [],
    }));
    vi.mocked(getGroupedSuggestions).mockResolvedValue(suggestions());
    vi.mocked(getMaterialDiscovery).mockResolvedValue(materialPage([material()]));

    render(<MaterialSearchPage />);
    const input = await screen.findByDisplayValue(professor.name);
    input.focus();
    fireEvent.change(input, { target: { value: '' } });
    expect(navigation.push).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: 'Otro' } });
    expect(input).toHaveFocus();
    expect(input).toHaveValue('Otro');
    fireEvent.click(screen.getByRole('button', { name: 'Borrar selección de profesor/a' }));
    expect(navigation.push).toHaveBeenLastCalledWith('/buscar?q=grafos');
  });

  it('returns keyboard focus to the compact professor input when clearing the URL filter', async () => {
    const user = userEvent.setup();
    const professor = { id: '20000000-0000-4000-8000-000000000101', name: 'Zoe Navarro' };
    navigation.searchParams = new URLSearchParams(`q=grafos&professorId=${professor.id}`);
    vi.mocked(api.get).mockImplementation(async (path) => ({
      data: path === `/professors/${professor.id}` ? professor : [],
    }));
    vi.mocked(getGroupedSuggestions).mockResolvedValue(suggestions());
    vi.mocked(getMaterialDiscovery).mockResolvedValue(materialPage([material()]));

    const { rerender } = render(<MaterialSearchPage />);
    const input = await screen.findByDisplayValue(professor.name);
    input.focus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Borrar selección de profesor/a' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(navigation.push).toHaveBeenLastCalledWith('/buscar?q=grafos');
    expect(input).toHaveFocus();

    navigation.searchParams = new URLSearchParams('q=grafos');
    rerender(<MaterialSearchPage />);
    const replacement = screen.getByRole('combobox', { name: 'Profesor/a' });
    expect(replacement).toHaveFocus();
    await user.keyboard('Otro');
    expect(replacement).toHaveValue('Otro');
  });

  it('dismisses professor suggestions before closing the mobile filter sheet on Escape', async () => {
    const user = userEvent.setup();
    vi.mocked(api.get).mockImplementation(async (path) => ({
      data: path === '/professors' ? { data: [{ id: 'professor', name: 'Zoe Navarro' }] } : [],
    }));
    vi.mocked(getGroupedSuggestions).mockResolvedValue(suggestions());
    vi.mocked(getMaterialDiscovery).mockResolvedValue(materialPage([material()]));
    navigation.searchParams = new URLSearchParams('q=grafos');
    render(<MaterialSearchPage />);

    const trigger = screen.getByRole('button', { name: 'Mostrar filtros' });
    await user.click(trigger);
    const sheet = screen.getByRole('dialog');
    const input = within(sheet).getByRole('combobox', { name: 'Profesor/a' });
    await user.type(input, 'navarro');
    expect(await within(sheet).findByRole('option', { name: 'Zoe Navarro' })).toBeVisible();

    await user.keyboard('{Escape}');
    expect(sheet).toBeVisible();
    expect(within(sheet).queryByRole('listbox')).not.toBeInTheDocument();
    expect(input).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(sheet).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('drops every filter when the mobile sheet is cleared and applied', async () => {
    const user = userEvent.setup();
    vi.mocked(getGroupedSuggestions).mockResolvedValue(suggestions());
    vi.mocked(getMaterialDiscovery).mockResolvedValue(materialPage([material()]));
    navigation.searchParams = new URLSearchParams(
      `q=grafos&subjectId=${subjectId}&resourceType=FINAL&academicYear=2024&professorId=professor&sort=RECENT`,
    );
    render(<MaterialSearchPage />);

    await user.click(screen.getByRole('button', { name: 'Mostrar filtros' }));
    const sheet = screen.getByRole('dialog');
    await user.click(within(sheet).getByRole('button', { name: 'Limpiar filtros' }));
    await user.click(within(sheet).getByRole('button', { name: 'Aplicar filtros' }));

    expect(navigation.push).toHaveBeenLastCalledWith('/buscar?q=grafos&sort=RECENT');
  });

  it('switches result groups without dropping filters or refetching resources', async () => {
    navigation.searchParams = new URLSearchParams('q=algebra&resourceType=PARCIAL&sort=RECENT');
    vi.mocked(getGroupedSuggestions).mockResolvedValue(
      suggestions([
        { kind: 'SUBJECT', id: subjectId, name: 'Álgebra I', code: 'ALG-01', faculty: fiUnju },
      ]),
    );
    vi.mocked(getMaterialDiscovery).mockResolvedValue(materialPage([material()]));
    render(<MaterialSearchPage />);

    const groups = await screen.findByRole('navigation', { name: 'Grupos de resultados' });
    fireEvent.click(within(groups).getByRole('button', { name: /Materias/ }));
    expect(screen.getByRole('region', { name: 'Materias coincidentes' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Recursos encontrados' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Quitar filtro Tipo: Parcial' })).toBeInTheDocument();
    fireEvent.click(within(groups).getByRole('button', { name: /Materiales/ }));
    expect(screen.getByRole('region', { name: 'Recursos encontrados' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Materias coincidentes' })).not.toBeInTheDocument();
    expect(getMaterialDiscovery).toHaveBeenCalledTimes(1);
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it('opens a URL-backed preview without replacing or refetching the search results', async () => {
    const query = 'q=grafos&resourceType=FINAL&sort=RECENT&page=2';
    navigation.searchParams = new URLSearchParams(query);
    vi.mocked(getGroupedSuggestions).mockResolvedValue(suggestions());
    vi.mocked(getMaterialDiscovery).mockResolvedValue(materialPage([material()], 2));
    const view = render(<MaterialSearchPage />);
    await screen.findByText('Parcial resuelto de complejidad');

    navigation.searchParams = new URLSearchParams(`${query}&archivo=material-1`);
    view.rerender(<MaterialSearchPage />);
    expect(
      await screen.findByRole('dialog', { name: 'Parcial resuelto de complejidad' }),
    ).toBeInTheDocument();
    expect(getMaterialDiscovery).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar vista previa' }));
    expect(navigation.replace).toHaveBeenCalledWith(`/buscar?${query}`, { scroll: false });
  });

  it('updates sorting in the URL and reloads results when browser state changes', async () => {
    navigation.searchParams = new URLSearchParams('q=grafos&resourceType=FINAL&page=2');
    vi.mocked(getGroupedSuggestions).mockResolvedValue(suggestions());
    vi.mocked(getMaterialDiscovery).mockResolvedValue(
      materialPage([material({ title: 'Guía de grafos' })], 2),
    );

    const view = render(<MaterialSearchPage />);
    await screen.findByRole('heading', { name: 'Guía de grafos' });

    fireEvent.change(screen.getByRole('combobox', { name: 'Ordenar por' }), {
      target: { value: 'RECENT' },
    });
    expect(navigation.push).toHaveBeenCalledWith('/buscar?q=grafos&resourceType=FINAL&sort=RECENT');

    navigation.searchParams = new URLSearchParams('q=álgebra');
    vi.mocked(getGroupedSuggestions).mockResolvedValueOnce(suggestions());
    vi.mocked(getMaterialDiscovery).mockResolvedValueOnce(
      materialPage([material({ title: 'Apunte de álgebra' })]),
    );
    view.rerender(<MaterialSearchPage />);

    await waitFor(() => {
      expect(getMaterialDiscovery).toHaveBeenLastCalledWith({
        search: 'álgebra',
        sort: 'RELEVANCE',
        page: 1,
        limit: 10,
      });
    });
    expect(await screen.findByRole('heading', { name: 'Apunte de álgebra' })).toBeInTheDocument();
  });

  it('reloads only the resources when the sort or page changes', async () => {
    navigation.searchParams = new URLSearchParams('q=grafos&resourceType=FINAL&page=2');
    vi.mocked(api.get).mockClear();
    vi.mocked(getGroupedSuggestions).mockResolvedValue(suggestions());
    vi.mocked(getMaterialDiscovery).mockResolvedValueOnce(
      materialPage([material({ title: 'Guía de grafos' })], 2),
    );

    const view = render(<MaterialSearchPage />);
    await screen.findByRole('heading', { name: 'Guía de grafos' });

    let resolveSorted: (page: Paginated<Material>) => void = () => undefined;
    vi.mocked(getMaterialDiscovery).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveSorted = resolve;
      }),
    );
    navigation.searchParams = new URLSearchParams('q=grafos&resourceType=FINAL&sort=RECENT');
    view.rerender(<MaterialSearchPage />);

    expect(await screen.findByText('Buscando recursos…')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Guía de grafos' })).not.toBeInTheDocument();
    resolveSorted(materialPage([material({ title: 'Final reciente de grafos' })]));
    expect(
      await screen.findByRole('heading', { name: 'Final reciente de grafos' }),
    ).toBeInTheDocument();

    expect(getMaterialDiscovery).toHaveBeenLastCalledWith({
      search: 'grafos',
      resourceType: 'FINAL',
      sort: 'RECENT',
      page: 1,
      limit: 10,
    });
    expect(getMaterialDiscovery).toHaveBeenCalledTimes(2);
    expect(getGroupedSuggestions).toHaveBeenCalledTimes(1);
    expect(vi.mocked(api.get).mock.calls.map(([path]) => path)).toEqual(['/subjects']);
  });

  it('keeps resource results available when the optional subject suggestions fail', async () => {
    navigation.searchParams = new URLSearchParams('q=grafos&resourceType=FINAL');
    vi.mocked(getGroupedSuggestions).mockRejectedValueOnce(new Error('suggestions unavailable'));
    vi.mocked(getMaterialDiscovery).mockResolvedValueOnce(materialPage([material()]));

    render(<MaterialSearchPage />);

    expect(await screen.findByText('Contexto parcial')).toBeInTheDocument();
    expect(screen.getByText('Parcial resuelto de complejidad')).toBeInTheDocument();
    expect(getMaterialDiscovery).toHaveBeenCalledWith({
      search: 'grafos',
      resourceType: 'FINAL',
      sort: 'RELEVANCE',
      page: 1,
      limit: 10,
    });
    expect(screen.getByRole('searchbox')).toHaveValue('grafos');
    expect(screen.getByRole('button', { name: 'Quitar filtro Tipo: Final' })).toBeInTheDocument();
  });

  it('distinguishes no matches from an empty filtered result and keeps the query when filters clear', async () => {
    navigation.searchParams = new URLSearchParams('q=sin-resultados');
    vi.mocked(getGroupedSuggestions).mockResolvedValueOnce(suggestions());
    vi.mocked(getMaterialDiscovery).mockResolvedValueOnce(materialPage([]));

    const view = render(<MaterialSearchPage />);

    expect(
      await screen.findByRole('heading', { name: 'No encontramos coincidencias' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toHaveValue('sin-resultados');

    navigation.searchParams = new URLSearchParams('q=sin-resultados&resourceType=FINAL');
    vi.mocked(getGroupedSuggestions).mockResolvedValueOnce(suggestions());
    vi.mocked(getMaterialDiscovery).mockResolvedValueOnce(materialPage([]));
    view.rerender(<MaterialSearchPage />);

    expect(
      await screen.findByRole('heading', { name: 'No hay resultados con estos filtros' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Quitar todos los filtros' }));
    expect(navigation.push).toHaveBeenLastCalledWith('/buscar?q=sin-resultados');
  });

  it('retries a failed resource request without replacing the URL-backed state', async () => {
    navigation.searchParams = new URLSearchParams('q=grafos&academicYear=2026');
    vi.mocked(getGroupedSuggestions).mockResolvedValue(suggestions());
    vi.mocked(getMaterialDiscovery)
      .mockRejectedValueOnce(new Error('materials unavailable'))
      .mockResolvedValueOnce(materialPage([material({ title: 'Apunte de grafos' })]));

    render(<MaterialSearchPage />);

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toHaveValue('grafos');
    expect(screen.queryByText('Buscando recursos…')).not.toBeInTheDocument();
    const groups = screen.getByRole('navigation', { name: 'Grupos de resultados' });
    expect(within(groups).getByRole('button', { name: 'Materias' })).toBeInTheDocument();
    expect(within(groups).queryByRole('button', { name: 'Materias 0' })).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Quitar filtro Ciclo lectivo: 2026' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('heading', { name: 'Apunte de grafos' })).toBeInTheDocument();
    expect(getMaterialDiscovery).toHaveBeenCalledTimes(2);
    expect(navigation.push).not.toHaveBeenCalled();
  });

  // openspec events/discovery «Eventos in search», scenario «Searching «programación»».
  it('lists matching eventos as their own group after the resources, each linking to its ficha', async () => {
    navigation.searchParams = new URLSearchParams('q=programaci%C3%B3n');
    vi.mocked(getGroupedSuggestions).mockResolvedValue({
      subjects: [],
      materials: [],
      events: [
        {
          kind: 'EVENT',
          id: 'event-1',
          title: 'Jornada de Programación Competitiva',
          category: 'COMPETITION',
          faculty: { id: 'faculty-fi', name: 'Facultad de Ingeniería', shortName: 'FI' },
          nextDate: { id: 'date-2', startsAt: '2026-12-05T20:30:00.000Z', endsAt: null },
        },
      ],
    });
    vi.mocked(getMaterialDiscovery).mockResolvedValue(
      materialPage([material({ title: 'Apunte de programación' })]),
    );

    render(<MaterialSearchPage />);

    const group = await screen.findByRole('region', { name: 'Eventos' });
    const link = within(group).getByRole('link', { name: /Jornada de Programación Competitiva/ });
    expect(link).toHaveAttribute('href', '/eventos/event-1?date=date-2');
    expect(link).toHaveTextContent('Competencia · SÁB 5 DIC · 17:30');
    expect(within(group).getAllByRole('link')).toHaveLength(1);
    expect(
      screen
        .getByRole('heading', { name: 'Recursos encontrados' })
        .compareDocumentPosition(within(group).getByRole('heading', { name: 'Eventos' })),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('shows no Eventos group when no evento matches', async () => {
    navigation.searchParams = new URLSearchParams('q=grafos');
    vi.mocked(getGroupedSuggestions).mockResolvedValue({ ...suggestions(), events: [] });
    vi.mocked(getMaterialDiscovery).mockResolvedValue(materialPage([material()]));

    render(<MaterialSearchPage />);

    expect(await screen.findByText('Parcial resuelto de complejidad')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Eventos' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Eventos' })).not.toBeInTheDocument();
  });
});
