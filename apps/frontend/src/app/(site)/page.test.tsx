import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { getCourseReviewDiscovery, getMaterialDiscovery } from '@/lib/discovery-client';

import Home from './page';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

vi.mock('@/lib/discovery-client', () => ({
  getCourseReviewDiscovery: vi.fn(),
  getGroupedSuggestions: vi.fn(),
  getMaterialDiscovery: vi.fn(),
}));

// The block itself is covered by UpcomingEventsBlock.test.tsx; here only its place counts.
vi.mock('@/components/events/UpcomingEventsBlock', () => ({
  UpcomingEventsBlock: () => (
    <section aria-labelledby="stub-upcoming">
      <h2 id="stub-upcoming">Próximamente en la FI</h2>
    </section>
  ),
}));

afterEach(cleanup);

const emptyPage = { data: [], meta: { page: 1, limit: 1, total: 0, totalPages: 0 } };

describe('Portada (/)', () => {
  // openspec events/discovery «Portada block», placed as the canvas «Portada» does:
  // after the recent resources and before the experiencias.
  it('shows the Próximamente block after the resources and before the experiencias', async () => {
    vi.mocked(getMaterialDiscovery).mockResolvedValue(emptyPage);
    vi.mocked(getCourseReviewDiscovery).mockResolvedValue({
      ...emptyPage,
      aggregate: { averageRecommendation: null, reviewCount: 0 },
    });

    render(<Home />);

    const finals = await screen.findByRole('heading', { name: 'Finales para preparar.' });
    const upcoming = screen.getByRole('heading', { name: 'Próximamente en la FI' });
    const experiences = screen.getByRole('heading', { name: 'Experiencias de estudiantes.' });
    expect(finals.compareDocumentPosition(upcoming)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(upcoming.compareDocumentPosition(experiences)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});
