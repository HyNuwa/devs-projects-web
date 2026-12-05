import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getExperiencesOverview, type ExperiencesOverview } from '@/lib/experiences-client';

import { HomeExperiences } from './HomeExperiences';

vi.mock('@/lib/experiences-client', () => ({ getExperiencesOverview: vi.fn() }));
// The card itself is covered by ExperienceCard's tests; here only which entries reach it.
vi.mock('@/components/experiences/ExperienceCard', () => ({
  ExperienceCard: ({
    entry,
  }: {
    entry: { kind: string; review?: { id: string }; exam?: { id: string } };
  }) => <article>{entry.kind === 'review' ? entry.review?.id : entry.exam?.id}</article>,
}));

const recent = (n: number) =>
  Array.from({ length: n }, (_, index) =>
    index % 2 === 0
      ? { kind: 'review' as const, review: { id: `review-${index}` } }
      : { kind: 'exam' as const, exam: { id: `exam-${index}` } },
  ) as unknown as ExperiencesOverview['recent'];

const overview = (entries: ExperiencesOverview['recent']) =>
  ({ recent: entries }) as unknown as ExperiencesOverview;

afterEach(cleanup);
beforeEach(() => vi.mocked(getExperiencesOverview).mockReset());

describe('HomeExperiences (Portada «Experiencias de estudiantes»)', () => {
  it('shows the 3 latest reseñas and finales with «Ver todas»', async () => {
    vi.mocked(getExperiencesOverview).mockResolvedValue(overview(recent(5)));

    render(<HomeExperiences />);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Experiencias de estudiantes' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('article').map((card) => card.textContent)).toEqual([
      'review-0',
      'exam-1',
      'review-2',
    ]);
    expect(screen.getByRole('link', { name: /Ver todas/ })).toHaveAttribute(
      'href',
      '/experiencias',
    );
  });

  it.each([
    ['there are no experiencias', false],
    ['the API fails', true],
  ])('is not shown when %s', async (_case, fails) => {
    if (fails) vi.mocked(getExperiencesOverview).mockRejectedValueOnce(new Error('unavailable'));
    else vi.mocked(getExperiencesOverview).mockResolvedValue(overview(recent(0)));

    const { container } = render(<HomeExperiences />);

    await act(async () => {});
    expect(getExperiencesOverview).toHaveBeenCalledTimes(1);
    expect(container).toBeEmptyDOMElement();
  });
});
