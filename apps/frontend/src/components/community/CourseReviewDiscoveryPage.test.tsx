import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '@/lib/api';
import { getCourseReviewDiscovery } from '@/lib/discovery-client';
import type { DiscoveryCourseReview, DiscoveryCourseReviewList } from '@/types/discovery';

import { CourseReviewDiscoveryPage } from './CourseReviewDiscoveryPage';

const navigation = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  searchParams: new URLSearchParams(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: navigation.push, replace: navigation.replace }),
  useSearchParams: () => navigation.searchParams,
}));

vi.mock('@/lib/api', () => ({ api: { get: vi.fn() } }));

vi.mock('@/lib/discovery-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/discovery-client')>();
  return { ...actual, getCourseReviewDiscovery: vi.fn() };
});

const subjectId = '20000000-0000-4000-8000-000000000001';
const professorId = '20000000-0000-4000-8000-000000000002';

function review(overrides: Partial<DiscoveryCourseReview> = {}): DiscoveryCourseReview {
  return {
    academicYear: 2026,
    attempt: 'PRIMERA_CURSADA',
    author: { username: 'Anónimo' },
    condition: 'REGULAR',
    createdAt: '2026-08-31T12:00:00.000Z',
    difficulty: 'ALTA',
    excerpt:
      'La cursada tuvo práctica semanal y resultó mucho más clara con los ejercicios resueltos.',
    id: 'review-1',
    professor: { id: professorId, name: 'Ing. Laura Quiroga' },
    professorName: null,
    recommendation: 4,
    shift: 'TARDE',
    subject: {
      href: '/materias/ED-01',
      id: subjectId,
      name: 'Estructuras de Datos',
      code: 'ED-01',
    },
    updatedAt: '2026-08-31T12:00:00.000Z',
    ...overrides,
  };
}

function resultPage(
  data: DiscoveryCourseReview[],
  page = 1,
  totalPages = data.length > 0 ? page : 0,
): DiscoveryCourseReviewList {
  const total = data.length > 0 ? Math.max(totalPages * 10, data.length) : 0;
  return {
    aggregate: { averageRecommendation: data.length > 0 ? 4 : null, reviewCount: data.length },
    data,
    meta: { limit: 10, page, total, totalPages },
  };
}

function mockFilterOptions() {
  vi.mocked(api.get).mockImplementation((path, config) => {
    if (path === '/subjects') {
      return Promise.resolve({
        data: [{ code: 'ED-01', description: null, id: subjectId, name: 'Estructuras de Datos' }],
      });
    }
    if (path === '/professors' && config?.params?.search === 'quiroga') {
      return Promise.resolve({
        data: { data: [{ id: professorId, name: 'Ing. Laura Quiroga' }] },
      });
    }
    return Promise.reject(new Error(`Unexpected request: ${path}`));
  });
}

describe('CourseReviewDiscoveryPage', () => {
  beforeEach(() => {
    navigation.push.mockReset();
    navigation.replace.mockReset();
    navigation.searchParams = new URLSearchParams();
    vi.mocked(api.get).mockReset();
    vi.mocked(getCourseReviewDiscovery).mockReset();
    mockFilterOptions();
  });

  afterEach(cleanup);

  it('applies a professor suggestion only after confirming the draft filters', async () => {
    navigation.searchParams = new URLSearchParams('academicYear=2026&page=2');
    vi.mocked(getCourseReviewDiscovery).mockResolvedValue(resultPage([review()], 2));
    render(<CourseReviewDiscoveryPage />);

    const input = screen.getByRole('combobox', { name: 'Profesor/a' });
    fireEvent.change(input, { target: { value: 'quiroga' } });
    fireEvent.click(await screen.findByRole('option', { name: 'Ing. Laura Quiroga' }));
    expect(input).toHaveValue('Ing. Laura Quiroga');
    expect(navigation.push).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar filtros' }));
    expect(navigation.push).toHaveBeenLastCalledWith(
      expect.stringMatching(
        new RegExp(
          `^/resenas\\?(?=.*academicYear=2026)(?=.*professorId=${professorId})(?!.*page=)`,
        ),
      ),
    );
  });

  it('loads URL-backed filters and presents scoped average/count with anonymous identity', async () => {
    navigation.searchParams = new URLSearchParams(
      `subjectId=${subjectId}&difficulty=ALTA&sort=STARS_DESC&page=2`,
    );
    vi.mocked(getCourseReviewDiscovery).mockResolvedValue(resultPage([review()], 2));

    const { container } = render(<CourseReviewDiscoveryPage />);

    expect(await screen.findByRole('link', { name: 'Estructuras de Datos' })).toBeInTheDocument();
    // The root layout owns the only <main> landmark.
    expect(container.querySelector('main')).toBeNull();
    expect(screen.getByText('Anónimo')).toBeInTheDocument();
    expect(screen.getByText('4,0')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(getCourseReviewDiscovery).toHaveBeenCalledWith(
      expect.objectContaining({
        difficulty: 'ALTA',
        limit: 10,
        page: 2,
        sort: 'STARS_DESC',
        subjectId,
      }),
    );
    expect(
      screen.getByRole('button', { name: 'Quitar filtro Dificultad: Alta' }),
    ).toBeInTheDocument();
  });

  it('updates sort in the URL while retaining approved filters', async () => {
    navigation.searchParams = new URLSearchParams('difficulty=ALTA&sort=STARS_DESC&page=2');
    vi.mocked(getCourseReviewDiscovery).mockResolvedValue(resultPage([review()], 2));

    render(<CourseReviewDiscoveryPage />);
    await screen.findByRole('link', { name: 'Estructuras de Datos' });
    fireEvent.click(screen.getByRole('button', { name: 'Recientes' }));

    expect(navigation.push).toHaveBeenCalledWith('/resenas?difficulty=ALTA');
  });

  it('keeps filters when pagination creates the next shareable URL', async () => {
    navigation.searchParams = new URLSearchParams('difficulty=ALTA');
    vi.mocked(getCourseReviewDiscovery).mockResolvedValue(resultPage([review()], 1, 3));

    render(<CourseReviewDiscoveryPage />);

    expect(await screen.findByRole('link', { name: 'Siguiente' })).toHaveAttribute(
      'href',
      '/resenas?difficulty=ALTA&page=2',
    );
    expect(screen.getByText('Página 1 de 3')).toBeInTheDocument();
  });

  it('distinguishes a filtered empty state and can clear filters without losing the page route', async () => {
    navigation.searchParams = new URLSearchParams('attempt=PRIMERA_RECURSADA');
    vi.mocked(getCourseReviewDiscovery).mockResolvedValue(resultPage([]));

    render(<CourseReviewDiscoveryPage />);

    expect(
      await screen.findByRole('heading', { name: 'No hay reseñas con estos filtros' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Quitar todos los filtros' }));
    expect(navigation.push).toHaveBeenLastCalledWith('/resenas');
  });

  it('keeps URL-backed state when the review request fails and retries it', async () => {
    navigation.searchParams = new URLSearchParams('academicYear=2026');
    vi.mocked(getCourseReviewDiscovery)
      .mockRejectedValueOnce(new Error('reviews unavailable'))
      .mockResolvedValueOnce(resultPage([review({ id: 'review-2' })]));

    render(<CourseReviewDiscoveryPage />);

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'Estructuras de Datos' })).toBeInTheDocument(),
    );
    expect(getCourseReviewDiscovery).toHaveBeenCalledTimes(2);
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it('replaces an out-of-range page with the last page without dropping query parameters', async () => {
    const query = 'difficulty=ALTA&sort=STARS_DESC&ref=a&ref=b';
    navigation.searchParams = new URLSearchParams(`${query}&page=999`);
    const lastPage = resultPage([review()], 2, 2);
    vi.mocked(getCourseReviewDiscovery)
      .mockResolvedValueOnce({
        ...lastPage,
        data: [],
        meta: { ...lastPage.meta, page: 999 },
      })
      .mockResolvedValueOnce(lastPage);

    const view = render(<CourseReviewDiscoveryPage />);

    await waitFor(() => {
      expect(navigation.replace).toHaveBeenCalledWith(`/resenas?${query}&page=2`, {
        scroll: false,
      });
    });
    expect(screen.queryByText('No hay reseñas con estos filtros')).not.toBeInTheDocument();

    navigation.searchParams = new URLSearchParams(`${query}&page=2`);
    view.rerender(<CourseReviewDiscoveryPage />);

    expect(await screen.findByText('Página 2 de 2')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Anterior' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Estructuras de Datos' })).toBeInTheDocument();
    expect(navigation.replace).toHaveBeenCalledTimes(1);
  });

  it('omits the page when the only valid page is the first', async () => {
    navigation.searchParams = new URLSearchParams('difficulty=ALTA&page=999');
    const firstPage = resultPage([review()], 1, 1);
    vi.mocked(getCourseReviewDiscovery).mockResolvedValueOnce({
      ...firstPage,
      data: [],
      meta: { ...firstPage.meta, page: 999 },
    });

    render(<CourseReviewDiscoveryPage />);

    await waitFor(() => {
      expect(navigation.replace).toHaveBeenCalledWith('/resenas?difficulty=ALTA', {
        scroll: false,
      });
    });
  });

  it('keeps the empty state when there is no valid page', async () => {
    navigation.searchParams = new URLSearchParams('attempt=PRIMERA_RECURSADA&page=999');
    vi.mocked(getCourseReviewDiscovery).mockResolvedValueOnce(resultPage([], 999, 0));

    render(<CourseReviewDiscoveryPage />);

    expect(
      await screen.findByRole('heading', { name: 'No hay reseñas con estos filtros' }),
    ).toBeInTheDocument();
    expect(navigation.replace).not.toHaveBeenCalled();
  });
});
