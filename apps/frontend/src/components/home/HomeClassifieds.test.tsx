import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { listNotices } from '@/lib/classifieds-client';
import { resetUbicacionStore, useUbicacionStore } from '@/stores/ubicacionStore';
import { homeNotice } from '@/test/home';

import { HomeClassifieds } from './HomeClassifieds';

vi.mock('@/lib/classifieds-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/classifieds-client')>()),
  listNotices: vi.fn(),
}));

const requests = () => vi.mocked(listNotices).mock.calls.map(([params]) => params.toString());

afterEach(cleanup);
beforeEach(() => {
  vi.mocked(listNotices).mockReset();
  resetUbicacionStore();
  useUbicacionStore.setState({ ready: true, ubicacion: null });
});

describe('HomeClassifieds (Portada «Entre estudiantes»)', () => {
  it('shows the latest public avisos as cards with intent, price and facultad', async () => {
    vi.mocked(listNotices).mockResolvedValue({
      items: [
        homeNotice(),
        homeNotice({
          id: 'notice-2',
          title: 'Cálculo de Stewart',
          intent: 'SEEK_ITEM',
          price: null,
          priceMode: 'OFFERS',
        }),
      ],
      nextOffset: null,
    });

    render(<HomeClassifieds />);

    const [sell, seek] = await screen.findAllByRole('article');
    expect(requests()).toEqual(['tab=items']);
    expect(within(sell).getByText('Vendo')).toBeInTheDocument();
    expect(within(sell).getByText(/35\.000/)).toBeInTheDocument();
    expect(within(sell).getByText('FI')).toBeInTheDocument();
    expect(within(sell).getByRole('link', { name: /Ver publicación/ })).toHaveAttribute(
      'href',
      '/clasificados/notice-1',
    );
    expect(within(seek).getByText('Busco')).toBeInTheDocument();
    expect(within(seek).getByText('Escucho ofertas')).toBeInTheDocument();
  });

  it('filters by the concept chips with real classifieds filters', async () => {
    const user = userEvent.setup();
    vi.mocked(listNotices).mockResolvedValue({ items: [homeNotice()], nextOffset: null });

    render(<HomeClassifieds />);
    await screen.findByRole('article');
    await user.click(screen.getByRole('button', { name: 'Vendo' }));
    await user.click(screen.getByRole('button', { name: 'Libros' }));

    expect(screen.getByRole('button', { name: 'Libros' })).toHaveAttribute('aria-pressed', 'true');
    expect(requests()).toEqual(['tab=items', 'tab=items&intent=SELL', 'tab=items&category=BOOKS']);
  });

  it('shows an empty state for a filter without avisos and keeps the publish card', async () => {
    vi.mocked(listNotices).mockResolvedValue({ items: [], nextOffset: null });

    render(<HomeClassifieds />);

    expect(await screen.findByText(/Todavía no hay publicaciones/)).toBeInTheDocument();
    const publish = screen.getByRole('complementary', { name: '¿Tenés algo para publicar?' });
    expect(within(publish).getByRole('link', { name: /Publicar gratis/ })).toHaveAttribute(
      'href',
      '/clasificados/nuevo',
    );
  });
});
