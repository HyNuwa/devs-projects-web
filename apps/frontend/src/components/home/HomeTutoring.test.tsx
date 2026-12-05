import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { listNotices } from '@/lib/classifieds-client';
import { resetUbicacionStore, useUbicacionStore } from '@/stores/ubicacionStore';
import { homeNotice } from '@/test/home';

import { HomeTutoring } from './HomeTutoring';

vi.mock('@/lib/classifieds-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/classifieds-client')>()),
  listNotices: vi.fn(),
}));

const tutor = homeNotice({
  id: 'tutor-1',
  title: 'Clases de Análisis Matemático I',
  intent: 'OFFER_TUTORING',
  category: null,
  price: 3000,
  modality: 'VIRTUAL',
  schedule: 'Lun, Mié y Vie',
  subjects: [{ subject: { id: 'subject-am1', name: 'Análisis Matemático I' } }],
});

afterEach(cleanup);
beforeEach(() => {
  vi.mocked(listNotices).mockReset();
  resetUbicacionStore();
  useUbicacionStore.setState({ ready: true, ubicacion: null });
});

describe('HomeTutoring (Portada «Tutorías entre estudiantes»)', () => {
  it('shows tutoría avisos with materias, price, modality and schedule', async () => {
    vi.mocked(listNotices).mockResolvedValue({ items: [tutor], nextOffset: null });

    render(<HomeTutoring />);

    const card = await screen.findByRole('article');
    expect(vi.mocked(listNotices).mock.calls[0][0].toString()).toBe('tab=tutoring');
    expect(within(card).getByText('Camila R.')).toBeInTheDocument();
    expect(within(card).getByText('Ofrece tutoría')).toBeInTheDocument();
    expect(within(card).getByText('Virtual')).toBeInTheDocument();
    expect(within(card).getByText('Lun, Mié y Vie')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: /Ver perfil/ })).toHaveAttribute(
      'href',
      '/clasificados/tutor-1',
    );
  });

  // Audit C2: classifieds carry no tutor ratings, reviews or review counts.
  it('never shows stars, ratings or review counts', async () => {
    vi.mocked(listNotices).mockResolvedValue({ items: [tutor], nextOffset: null });

    const { container } = render(<HomeTutoring />);

    await screen.findByRole('article');
    expect(container.textContent).not.toMatch(/★|opini|valorad|reseña|\(\d+\)/i);
    expect(screen.getByRole('link', { name: /Buscar tutor/ })).toHaveAttribute(
      'href',
      '/clasificados?tab=tutoring&intent=OFFER_TUTORING',
    );
  });

  it('is not shown without tutoría avisos', async () => {
    vi.mocked(listNotices).mockResolvedValue({ items: [], nextOffset: null });

    const { container } = render(<HomeTutoring />);

    await vi.waitFor(() => expect(listNotices).toHaveBeenCalled());
    await Promise.resolve();
    expect(container).toBeEmptyDOMElement();
  });
});
