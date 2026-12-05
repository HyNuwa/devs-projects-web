import { fiUnju } from '@/test/institutions';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '@/lib/api';
import {
  getCourseReviewDiscovery,
  getExamExperienceDiscovery,
  getMaterialDiscovery,
} from '@/lib/discovery-client';
import { getSubjectExperiencesSummary } from '@/lib/experiences-client';
import { summaryFixture } from '@/test/experiences';
import { getTopMaterials, type TopMaterials } from '@/lib/ranking-client';
import type { DiscoveryCourseReview, DiscoveryExamExperience } from '@/types/discovery';
import type { SubjectHub as SubjectHubType } from '@/types/subject';

import { SubjectHub } from './SubjectHub';

const navigation = vi.hoisted(() => ({ query: '' }));

vi.mock('next/navigation', () => ({
  usePathname: () => '/materias/ED-01',
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(navigation.query),
}));
vi.mock('@/lib/api', () => ({ api: { get: vi.fn() } }));

vi.mock('@/lib/ranking-client', () => ({ getTopMaterials: vi.fn() }));

vi.mock('@/components/discovery/MaterialPreviewDialog', () => ({
  MaterialPreviewDialog: ({
    file,
    onRequestClose,
    subjectName,
  }: {
    file: { title: string };
    onRequestClose: () => void;
    subjectName: string;
  }) => (
    <div aria-label={`Vista previa de ${file.title}`} role="dialog">
      {subjectName}
      <button onClick={onRequestClose} type="button">
        Cerrar
      </button>
    </div>
  ),
}));

vi.mock('@/lib/experiences-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/experiences-client')>()),
  getSubjectExperiencesSummary: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/lib/discovery-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/discovery-client')>();

  return {
    ...actual,
    getCourseReviewDiscovery: vi.fn(),
    getExamExperienceDiscovery: vi.fn(),
    getMaterialDiscovery: vi.fn(),
  };
});

const subject: SubjectHubType = {
  code: 'ED-01',
  description: 'Estructuras lineales, árboles y algoritmos fundamentales.',
  id: 'subject-1',
  name: 'Estructuras de Datos',
  professors: [],
  stats: { avgRecommendation: 4, examCount: 1, materialCount: 1, reviewCount: 1 },
  studyPlans: [],
  faculty: fiUnju,
};

function mockHubRequests() {
  vi.mocked(api.get).mockImplementation((path) => {
    if (path === '/subjects/ED-01') return Promise.resolve({ data: subject });
    if (path === '/subjects/ED-01/reviews') {
      return Promise.resolve({
        data: {
          conditionBreakdown: [{ _count: 1, condition: 'REGULAR' }],
          reviews: [
            {
              academicYear: 2026,
              attempt: 'PRIMERA_CURSADA',
              comment: 'Los parciales prácticos ayudaron a entender cómo preparar cada tema.',
              condition: 'REGULAR',
              createdAt: '2026-08-01T12:00:00.000Z',
              difficulty: 'ALTA',
              id: 'review-1',
              professorName: 'Ing. Laura Quiroga',
              recommendation: 4,
              shift: 'TARDE',
              subjectId: subject.id,
              updatedAt: '2026-08-01T12:00:00.000Z',
              user: { username: 'luciana' },
            },
          ],
        },
      });
    }
    if (path === '/subjects/ED-01/exams') {
      return Promise.resolve({
        data: [
          {
            comment: 'Tomaron complejidad y una defensa corta de las estructuras implementadas.',
            createdAt: '2026-08-02T12:00:00.000Z',
            examinerName: null,
            format: 'ORAL',
            id: 'exam-1',
            professor: null,
            professorId: null,
            session: 'FEBRERO_MARZO',
            shift: null,
            subjectId: subject.id,
            updatedAt: '2026-08-02T12:00:00.000Z',
            user: { username: 'Anónimo' },
            year: 2026,
          },
        ],
      });
    }

    return Promise.reject(new Error(`Unexpected request: ${path}`));
  });
}

const emptyTop: TopMaterials = { semester: { year: 2026, half: 2 }, entries: [] };

const top: TopMaterials = {
  semester: { year: 2026, half: 2 },
  entries: [
    {
      rank: 1,
      helpful: 12,
      material: {
        id: 'material-9',
        title: 'Resumen de árboles',
        resourceType: 'RESUMEN',
        fileType: 'pdf',
        academicYear: 2024,
        createdAt: '2024-05-01T12:00:00.000Z',
      },
    },
    {
      rank: 2,
      helpful: 1,
      material: {
        id: 'material-1',
        title: 'Parcial 1 resuelto',
        resourceType: 'PARCIAL',
        fileType: 'pdf',
        academicYear: null,
        createdAt: '2026-08-01T12:00:00.000Z',
      },
    },
  ],
};

afterEach(cleanup);

/** The list requests, without the per-type count reads (limit 1). */
const listRequests = () =>
  vi
    .mocked(getMaterialDiscovery)
    .mock.calls.map(([query]) => query)
    .filter((query) => query.limit !== 1);

function review(id: string, createdAt: string, excerpt: string): DiscoveryCourseReview {
  return {
    academicYear: 2025,
    attempt: 'PRIMERA_CURSADA',
    author: { username: 'Anónimo' },
    condition: 'REGULAR',
    createdAt,
    difficulty: 'MEDIA',
    excerpt,
    id,
    professor: null,
    professorName: null,
    recommendation: 4,
    shift: 'TARDE',
    subject: {
      code: 'ED-01',
      href: '/materias/ED-01',
      id: 'subject-1',
      name: 'Estructuras de Datos',
    },
    updatedAt: createdAt,
  };
}

function exam(id: string, createdAt: string, excerpt: string): DiscoveryExamExperience {
  return {
    author: { username: 'Anónimo' },
    createdAt,
    excerpt,
    format: 'ESCRITO',
    id,
    session: 'DICIEMBRE',
    subject: {
      code: 'ED-01',
      href: '/materias/ED-01',
      id: 'subject-1',
      name: 'Estructuras de Datos',
    },
    updatedAt: createdAt,
    year: 2025,
  };
}

describe('SubjectHub', () => {
  it('retains the subject also in the empty-materials call to action', async () => {
    vi.mocked(getMaterialDiscovery).mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });
    render(<SubjectHub code="ED-01" />);
    await screen.findByText('Todavía no hay materiales públicos');
    screen
      .getAllByRole('link', { name: 'Subir material' })
      .forEach((link) =>
        expect(link).toHaveAttribute('href', '/materiales/nuevo?subjectId=subject-1'),
      );
    expect(screen.queryByText(/recursos aprobados/i)).not.toBeInTheDocument();
  });
  it('starts uploads with this subject and describes shared, not approved, materials', async () => {
    render(<SubjectHub code="ED-01" />);
    const uploadLinks = await screen.findAllByRole('link', { name: 'Subir material' });
    uploadLinks.forEach((link) =>
      expect(link).toHaveAttribute('href', '/materiales/nuevo?subjectId=subject-1'),
    );
    expect(screen.getByText('Materiales compartidos para esta materia.')).toBeInTheDocument();
    expect(screen.queryByText(/recursos aprobados/i)).not.toBeInTheDocument();
  });
  beforeEach(() => {
    navigation.query = '';
    vi.mocked(api.get).mockReset();
    vi.mocked(getMaterialDiscovery).mockReset();
    vi.mocked(getSubjectExperiencesSummary)
      .mockReset()
      .mockResolvedValue({
        ...summaryFixture,
        subject: {
          code: 'ED-01',
          id: 'subject-1',
          name: 'Estructuras de Datos',
        },
      });
    mockHubRequests();
    vi.mocked(getTopMaterials).mockReset().mockResolvedValue(emptyTop);
    vi.mocked(getCourseReviewDiscovery)
      .mockReset()
      .mockResolvedValue({
        aggregate: { averageRecommendation: 4, reviewCount: 2 },
        data: [
          review('review-1', '2026-08-03T12:00:00.000Z', 'Las guías salvan el parcial.'),
          review('review-2', '2026-06-01T12:00:00.000Z', 'Cursada exigente pero clara.'),
        ],
        meta: { limit: 3, page: 1, total: 2, totalPages: 1 },
      } as never);
    vi.mocked(getExamExperienceDiscovery)
      .mockReset()
      .mockResolvedValue({
        data: [
          exam('exam-1', '2026-07-10T12:00:00.000Z', 'Tomaron árboles AVL.'),
          exam('exam-2', '2026-01-10T12:00:00.000Z', 'Final oral muy corto.'),
        ],
        meta: { limit: 3, page: 1, total: 2, totalPages: 1 },
      } as never);
    vi.mocked(getMaterialDiscovery).mockResolvedValue({
      data: [
        {
          downloadCount: 12,
          id: 'material-1',
          resourceType: 'PARCIAL',
          title: 'Parcial 1 resuelto',
        },
      ],
      meta: { limit: 20, page: 1, total: 1, totalPages: 1 },
    } as never);
  });

  it('names the facultad in every plan placement of the materia', async () => {
    const hub = vi.mocked(api.get).getMockImplementation()!;
    vi.mocked(api.get).mockImplementation((path, ...rest) =>
      path === '/subjects/ED-01'
        ? Promise.resolve({
            data: {
              ...subject,
              studyPlans: [
                {
                  year: 2,
                  semester: 1,
                  credits: null,
                  studyPlan: {
                    name: 'Plan 2023',
                    career: {
                      id: 'c-inf',
                      name: 'Ingeniería Informática',
                      code: 'II',
                      faculty: fiUnju,
                    },
                  },
                },
                {
                  year: 3,
                  semester: 0,
                  credits: 6,
                  studyPlan: {
                    name: 'Plan 2019',
                    career: {
                      id: 'c-ind',
                      name: 'Ingeniería Industrial',
                      code: 'IND',
                      faculty: fiUnju,
                    },
                  },
                },
                {
                  year: null,
                  semester: null,
                  credits: 4,
                  studyPlan: {
                    name: 'Plan 2020',
                    career: {
                      id: 'c-ele',
                      name: 'Ingeniería Electrónica',
                      code: 'IE',
                      faculty: fiUnju,
                    },
                  },
                },
              ],
            },
          })
        : hub(path, ...rest),
    );

    render(<SubjectHub code="ED-01" />);

    expect(
      await screen.findByText('FI (UNJU) · Ingeniería Informática · Año 2 · Cuatrimestre 1'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('FI (UNJU) · Ingeniería Industrial · Año 3 · Anual · 6 créditos'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('FI (UNJU) · Ingeniería Electrónica · Optativa · 4 créditos'),
    ).toBeInTheDocument();
  });

  it('shows the shared summary, its view-all link and no legacy experience tabs', async () => {
    const { container } = render(<SubjectHub code="ED-01" />);

    expect(
      await screen.findByRole('heading', { name: 'Estructuras de Datos' }),
    ).toBeInTheDocument();
    // The root layout owns the only <main> landmark.
    expect(container.querySelector('main')).toBeNull();

    expect(await screen.findByText('34')).toBeInTheDocument();
    expect(screen.getByText('24')).toBeInTheDocument();
    expect(screen.getByText('3,9/5')).toBeInTheDocument();
    expect(screen.getByText(/15 de 22/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /ver experiencias/i })).toHaveAttribute(
      'href',
      '/experiencias/ED-01',
    );
    expect(screen.getByRole('link', { name: 'Reseña de cursada' })).toHaveAttribute(
      'href',
      '/materias/ED-01/resenar',
    );
    expect(screen.getByRole('link', { name: 'Experiencia de final' })).toHaveAttribute(
      'href',
      '/materias/ED-01/final',
    );
    expect(screen.queryByRole('tab', { name: /reseñas/i })).toBeNull();
    expect(screen.queryByRole('tab', { name: /finales/i })).toBeNull();
  });

  it('keeps the materials view and its source-record links', async () => {
    render(<SubjectHub code="ED-01" />);

    await screen.findByRole('heading', { name: 'Estructuras de Datos' });
    await screen.findByRole('link', { name: /parcial 1 resuelto/i });

    expect(screen.getByRole('link', { name: /parcial 1 resuelto/i })).toHaveAttribute(
      'href',
      '/materiales/material-1',
    );
    expect(listRequests()).toContainEqual({
      limit: 20,
      page: 1,
      sort: 'RECENT',
      subjectId: subject.id,
    });
  });

  it('shows an error instead of no matches when the subject materials search fails', async () => {
    navigation.query = 'q=parcial';
    vi.mocked(getMaterialDiscovery).mockRejectedValueOnce(new Error('down'));
    render(<SubjectHub code="ED-01" />);

    const panel = within(await screen.findByRole('region', { name: 'Materiales' }));
    expect(await panel.findByRole('alert')).toHaveTextContent('No pudimos cargar los materiales');
    expect(panel.queryByText('No encontramos materiales para «parcial»')).not.toBeInTheDocument();
  });

  it('retries the same materials search without reloading the subject', async () => {
    navigation.query = 'q=parcial';
    vi.mocked(getMaterialDiscovery).mockRejectedValueOnce(new Error('down'));
    render(<SubjectHub code="ED-01" />);

    const panel = within(await screen.findByRole('region', { name: 'Materiales' }));
    await userEvent.setup().click(await panel.findByRole('button', { name: 'Reintentar' }));
    expect(await panel.findByRole('link', { name: /parcial 1 resuelto/i })).toBeInTheDocument();
    expect(panel.queryByRole('alert')).not.toBeInTheDocument();
    const request = {
      limit: 20,
      page: 1,
      search: 'parcial',
      sort: 'RELEVANCE',
      subjectId: subject.id,
    };
    expect(listRequests()).toEqual([request, request]);
    expect(
      vi.mocked(api.get).mock.calls.filter(([path]) => path === '/subjects/ED-01'),
    ).toHaveLength(1);
  });

  it('still shows no matches for a successful search with no results', async () => {
    navigation.query = 'q=parcial';
    vi.mocked(getMaterialDiscovery).mockResolvedValueOnce({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });
    render(<SubjectHub code="ED-01" />);

    const panel = within(await screen.findByRole('region', { name: 'Materiales' }));
    expect(await panel.findByText('No encontramos materiales para «parcial»')).toBeInTheDocument();
    expect(panel.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps materials usable when the summary fails, and retry heals only it', async () => {
    vi.mocked(getSubjectExperiencesSummary)
      .mockReset()
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValueOnce({
        ...summaryFixture,
        subject: {
          code: 'ED-01',
          id: 'subject-1',
          name: 'Estructuras de Datos',
        },
      });
    const user = userEvent.setup();
    render(<SubjectHub code="ED-01" />);

    await screen.findByRole('heading', { name: 'Estructuras de Datos' });
    await screen.findByRole('link', { name: /parcial 1 resuelto/i });
    expect(screen.getByRole('link', { name: /parcial 1 resuelto/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(vi.mocked(getSubjectExperiencesSummary)).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('34')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /parcial 1 resuelto/i })).toBeInTheDocument();
  });

  it('lists «Más útiles este cuatrimestre» with their count and opens the preview', async () => {
    vi.mocked(getTopMaterials).mockResolvedValue(top);
    const user = userEvent.setup();
    render(<SubjectHub code="ED-01" />);

    await screen.findByRole('heading', { name: 'Estructuras de Datos' });
    await screen.findByRole('link', { name: /parcial 1 resuelto/i });

    const section = screen.getByRole('region', { name: 'Más útiles este cuatrimestre' });
    const items = within(section).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('1.º');
    expect(items[0]).toHaveTextContent('Resumen de árboles');
    expect(items[0]).toHaveTextContent('12 «Me sirvió»');
    expect(items[1]).toHaveTextContent('1 «Me sirvió»');
    expect(getTopMaterials).toHaveBeenCalledWith('ED-01');

    await user.click(within(items[0]).getByRole('button', { name: /resumen de árboles/i }));
    expect(
      screen.getByRole('dialog', { name: 'Vista previa de Resumen de árboles' }),
    ).toHaveTextContent('Estructuras de Datos');
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('hides «Más útiles» when empty or when it cannot load', async () => {
    render(<SubjectHub code="ED-01" />);
    await screen.findByRole('heading', { name: 'Estructuras de Datos' });
    await screen.findByRole('link', { name: /parcial 1 resuelto/i });
    expect(screen.queryByRole('region', { name: 'Más útiles este cuatrimestre' })).toBeNull();
    cleanup();

    vi.mocked(getTopMaterials).mockRejectedValue(new Error('boom'));
    render(<SubjectHub code="ED-01" />);
    await screen.findByRole('heading', { name: 'Estructuras de Datos' });
    await screen.findByRole('link', { name: /parcial 1 resuelto/i });
    expect(screen.getByRole('link', { name: /parcial 1 resuelto/i })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Más útiles este cuatrimestre' })).toBeNull();
  });

  it('never calls the legacy subject reviews/exams endpoints', async () => {
    render(<SubjectHub code="ED-01" />);
    // Wait for the hub's own ready fetch to land.
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/subjects/ED-01'));
    const calls = vi.mocked(api.get).mock.calls.map(([path]) => String(path));
    expect(calls).not.toContain('/subjects/ED-01/reviews');
    expect(calls).not.toContain('/subjects/ED-01/exams');
  });
  it('shows one tile per material type with its count, linking to the filtered list', async () => {
    const totals: Record<string, number> = { PARCIAL: 24, FINAL: 12, APUNTE: 0 };
    vi.mocked(getMaterialDiscovery).mockImplementation(async (query) =>
      query.limit === 1
        ? ({
            data: [],
            meta: {
              limit: 1,
              page: 1,
              total: totals[query.resourceType ?? ''] ?? 3,
              totalPages: 1,
            },
          } as never)
        : ({ data: [], meta: { limit: 20, page: 1, total: 0, totalPages: 0 } } as never),
    );
    navigation.query = 'q=arbol';
    render(<SubjectHub code="ED-01" />);

    const tiles = within(await screen.findByRole('navigation', { name: 'Tipos de material' }));
    const parciales = await tiles.findByRole('link', { name: /Parciales.*24/ });
    expect(parciales).toHaveAttribute('href', '/materias/ED-01?q=arbol&resourceType=PARCIAL');
    expect(parciales).not.toHaveAttribute('aria-current');
    expect(tiles.getByRole('link', { name: /Finales.*12/ })).toBeInTheDocument();
    expect(tiles.getByRole('link', { name: /Guías de ejercicios/ })).toBeInTheDocument();
    expect(tiles.getAllByRole('link')).toHaveLength(6);
    expect(getMaterialDiscovery).toHaveBeenCalledWith({
      limit: 1,
      page: 1,
      resourceType: 'PARCIAL',
      subjectId: subject.id,
    });
  });

  it('filters the list by the type in the URL and clears it from the active tile', async () => {
    navigation.query = 'resourceType=PARCIAL';
    render(<SubjectHub code="ED-01" />);

    const active = await within(
      await screen.findByRole('navigation', { name: 'Tipos de material' }),
    ).findByRole('link', { name: /Parciales/ });
    expect(active).toHaveAttribute('aria-current', 'true');
    expect(active).toHaveAttribute('href', '/materias/ED-01');
    expect(await screen.findByRole('heading', { level: 2, name: 'Parciales' })).toBeInTheDocument();
    await waitFor(() =>
      expect(listRequests()).toContainEqual({
        limit: 20,
        page: 1,
        resourceType: 'PARCIAL',
        sort: 'RECENT',
        subjectId: subject.id,
      }),
    );
  });

  it('shows each material as a card with its context and «Ver»', async () => {
    vi.mocked(getMaterialDiscovery).mockResolvedValue({
      data: [
        {
          academicYear: 2025,
          downloadCount: 12,
          fileType: 'application/pdf',
          helpfulCount: 42,
          id: 'material-1',
          professor: { id: 'prof-1', name: 'Gómez' },
          resourceType: 'PARCIAL',
          title: 'Parcial 1 resuelto',
        },
        {
          academicYear: null,
          fileType: 'application/pdf',
          helpfulCount: 0,
          id: 'material-2',
          professor: { id: 'prof-2', name: 'Dr. Juan Pérez' },
          resourceType: 'FINAL',
          title: 'Final julio',
        },
      ],
      meta: { limit: 20, page: 1, total: 2, totalPages: 1 },
    } as never);
    render(<SubjectHub code="ED-01" />);

    expect(await screen.findByText('Dr. Juan Pérez · PDF')).toBeInTheDocument();
    const card = within(
      (await screen.findByRole('heading', { level: 3, name: 'Parcial 1 resuelto' })).closest(
        'article',
      )!,
    );
    expect(card.getByText('Ciclo 2025 · Prof. Gómez · PDF')).toBeInTheDocument();
    expect(card.getByText('42')).toBeInTheDocument();
    expect(card.getByRole('link', { name: /Ver Parcial 1 resuelto/ })).toHaveAttribute(
      'href',
      '/materiales/material-1',
    );
  });

  it('shows «Cómo les fue» with the three latest experiencias of the materia', async () => {
    render(<SubjectHub code="ED-01" />);

    const section = within(await screen.findByRole('region', { name: 'Cómo les fue' }));
    expect(await section.findByText(/Las guías salvan el parcial/)).toBeInTheDocument();
    expect(section.getByText(/Tomaron árboles AVL/)).toBeInTheDocument();
    expect(section.getByText(/Cursada exigente pero clara/)).toBeInTheDocument();
    expect(section.queryByText(/Final oral muy corto/)).toBeNull();
    expect(section.getByRole('link', { name: /Ver las 58/ })).toHaveAttribute(
      'href',
      '/experiencias/ED-01',
    );
    expect(getCourseReviewDiscovery).toHaveBeenCalledWith({
      limit: 3,
      sort: 'RECENT',
      subjectId: subject.id,
    });
    expect(section.queryByText(/me sirvió/i)).toBeNull();
  });

  it('keeps materials when the experiencias fail and retries only them', async () => {
    vi.mocked(getCourseReviewDiscovery).mockRejectedValueOnce(new Error('down'));
    const user = userEvent.setup();
    render(<SubjectHub code="ED-01" />);

    const section = within(await screen.findByRole('region', { name: 'Cómo les fue' }));
    expect(await section.findByRole('alert')).toHaveTextContent(
      'No pudimos cargar las experiencias',
    );
    expect(await screen.findByRole('link', { name: /parcial 1 resuelto/i })).toBeInTheDocument();
    await user.click(section.getByRole('button', { name: 'Reintentar' }));
    expect(await section.findByText(/Las guías salvan el parcial/)).toBeInTheDocument();
  });

  it('lists the cátedra with links and the write card actions', async () => {
    const hub = vi.mocked(api.get).getMockImplementation()!;
    vi.mocked(api.get).mockImplementation((path, ...rest) =>
      path === '/subjects/ED-01'
        ? Promise.resolve({
            data: {
              ...subject,
              professors: [{ professor: { bio: null, id: 'prof-1', name: 'Ana Gómez' } }],
            },
          })
        : hub(path, ...rest),
    );
    render(<SubjectHub code="ED-01" />);

    const catedra = within(await screen.findByRole('region', { name: 'Cátedra' }));
    expect(catedra.getByRole('link', { name: /Ana Gómez/ })).toHaveAttribute(
      'href',
      '/profesores/prof-1',
    );
    expect(catedra.getByText('AG')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Escribir reseña' })).toHaveAttribute(
      'href',
      '/materias/ED-01/resenar',
    );
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByText(/plan 20/i)).toBeNull();
  });
});
