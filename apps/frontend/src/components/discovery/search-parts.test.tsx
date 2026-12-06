import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getCourseReviewDiscovery, getExamExperienceDiscovery } from '@/lib/discovery-client';
import { MatchingSubjectCard, QueryHighlight, RelatedExperiences } from './search-parts';
import { api } from '@/lib/api';
import { fiUnju } from '@/test/institutions';

vi.mock('@/lib/api', () => ({ api: { get: vi.fn() } }));

vi.mock('@/lib/discovery-client', () => ({
  getCourseReviewDiscovery: vi.fn(),
  getExamExperienceDiscovery: vi.fn(),
}));
vi.mock('@/components/experiences/ExperienceCard', () => ({
  ExperienceCard: ({ entry }: { entry: { kind: string; review?: { excerpt: string } } }) => (
    <article>{entry.review?.excerpt ?? 'Experiencia de final'}</article>
  ),
}));
afterEach(cleanup);
beforeEach(() => {
  vi.mocked(getCourseReviewDiscovery).mockReset();
  vi.mocked(getExamExperienceDiscovery).mockReset();
  vi.mocked(getExamExperienceDiscovery).mockResolvedValue({
    data: [],
    meta: { page: 1, limit: 2, total: 0, totalPages: 0 },
  });
});

describe('concept search parts', () => {
  it('uses real placement/count context and links directly to the materia', async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: {
        studyPlans: [{ year: 1, semester: 2, studyPlan: { career: { name: 'Informática' } } }],
        stats: { materialCount: 93 },
      },
    });
    render(
      <MatchingSubjectCard
        subject={{
          kind: 'SUBJECT',
          id: 'subject-1',
          name: 'Álgebra I',
          code: 'ALG-01',
          faculty: fiUnju,
        }}
        query="algebra"
        fallbackHref="/buscar?subjectId=subject-1"
      />,
    );
    expect(await screen.findByText('1.º año · 2.º cuatrimestre · 93 recursos')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ir a la materia/ })).toHaveAttribute(
      'href',
      '/materias/ALG-01',
    );
    expect(screen.queryByText(/Plan /)).not.toBeInTheDocument();
  });
  it('highlights query terms accent-insensitively without interpreting markup', () => {
    const { container } = render(<QueryHighlight query="algebra <img>" text="Álgebra I <img>" />);
    expect(container.querySelector('mark')).toHaveTextContent('Álgebra');
    expect(container).toHaveTextContent('Álgebra I <img>');
    expect(container.querySelector('img')).toBeNull();
  });

  it('bounds related experiences to matching materias, not a global unfiltered feed', async () => {
    vi.mocked(getCourseReviewDiscovery).mockResolvedValue({
      data: [],
      aggregate: { averageRecommendation: null, reviewCount: 0 },
      meta: { page: 1, limit: 2, total: 0, totalPages: 0 },
    });
    render(<RelatedExperiences subjectIds={['subject-1', 'subject-2', 'subject-3']} />);
    await waitFor(() => expect(getCourseReviewDiscovery).toHaveBeenCalledTimes(2));
    expect(getCourseReviewDiscovery).toHaveBeenNthCalledWith(1, {
      subjectId: 'subject-1',
      limit: 2,
      page: 1,
    });
    expect(getExamExperienceDiscovery).toHaveBeenCalledTimes(2);
    expect(
      await screen.findByText('Todavía no hay experiencias para estas materias.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Me sirvió/)).not.toBeInTheDocument();
  });

  it('discloses related failures and retries the same materia without hiding other content', async () => {
    vi.mocked(getCourseReviewDiscovery)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({
        data: [],
        aggregate: { averageRecommendation: null, reviewCount: 0 },
        meta: { page: 1, limit: 2, total: 0, totalPages: 0 },
      });
    render(<RelatedExperiences subjectIds={['subject-1']} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar experiencias' }));
    expect(
      await screen.findByText('Todavía no hay experiencias para estas materias.'),
    ).toBeInTheDocument();
    expect(getCourseReviewDiscovery).toHaveBeenLastCalledWith({
      subjectId: 'subject-1',
      limit: 2,
      page: 1,
    });
  });
});
