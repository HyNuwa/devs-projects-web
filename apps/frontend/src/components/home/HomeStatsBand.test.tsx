import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  getCourseReviewDiscovery,
  getExamExperienceDiscovery,
  getMaterialDiscovery,
} from '@/lib/discovery-client';
import { useAuthStore } from '@/stores/authStore';
import { pageOf } from '@/test/home';

import { HomeStatsBand } from './HomeStatsBand';

vi.mock('@/lib/discovery-client', () => ({
  getCourseReviewDiscovery: vi.fn(),
  getExamExperienceDiscovery: vi.fn(),
  getMaterialDiscovery: vi.fn(),
}));

const totals = (resources: number, reviews: number, exams: number) => {
  vi.mocked(getMaterialDiscovery).mockResolvedValue(pageOf([], resources));
  vi.mocked(getCourseReviewDiscovery).mockResolvedValue({
    ...pageOf([], reviews),
    aggregate: { averageRecommendation: null, reviewCount: reviews },
  });
  vi.mocked(getExamExperienceDiscovery).mockResolvedValue(pageOf([], exams));
};

afterEach(cleanup);
beforeEach(() => {
  vi.mocked(getMaterialDiscovery).mockReset();
  vi.mocked(getCourseReviewDiscovery).mockReset();
  vi.mocked(getExamExperienceDiscovery).mockReset();
  useAuthStore.setState({ isLoading: false, user: null });
});

describe('HomeStatsBand (Portada community band)', () => {
  it('shows only the counts the API gives, never members', async () => {
    totals(4512, 1200, 34);

    render(<HomeStatsBand />);

    const band = await screen.findByRole('region', { name: 'La comunidad en números' });
    expect(within(band).getByText('4.512')).toBeInTheDocument();
    expect(within(band).getByText('recursos publicados')).toBeInTheDocument();
    expect(within(band).getByText('1.234')).toBeInTheDocument();
    expect(within(band).queryByText(/miembros/)).not.toBeInTheDocument();
    expect(within(band).getByRole('link', { name: /Sumate a la comunidad/ })).toHaveAttribute(
      'href',
      '/auth/register',
    );
  });

  it('drops a count that fails instead of estimating it', async () => {
    totals(10, 0, 0);
    vi.mocked(getExamExperienceDiscovery).mockRejectedValue(new Error('unavailable'));

    render(<HomeStatsBand />);

    const band = await screen.findByRole('region', { name: 'La comunidad en números' });
    expect(within(band).getByText('10')).toBeInTheDocument();
    expect(within(band).queryByText('experiencias compartidas')).not.toBeInTheDocument();
  });

  it('is not shown when no count is available', async () => {
    totals(0, 0, 0);

    const { container } = render(<HomeStatsBand />);

    await vi.waitFor(() => expect(getExamExperienceDiscovery).toHaveBeenCalled());
    await Promise.resolve();
    expect(container).toBeEmptyDOMElement();
  });
});
