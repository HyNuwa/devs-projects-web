import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/events/EventFicha', () => ({
  EventFicha: ({ dateId, id }: { dateId?: string; id: string }) => (
    <p>
      Ficha {id} · {dateId ?? 'sin fecha'}
    </p>
  ),
}));

import EventoPage, { metadata } from './page';

afterEach(cleanup);

const renderPage = async (date?: string | string[]) =>
  render(
    await EventoPage({
      params: Promise.resolve({ id: 'event-1' }),
      searchParams: Promise.resolve(date === undefined ? {} : { date }),
    }),
  );

describe('/eventos/[id]', () => {
  it('renders the ficha with the fecha from `?date=`', async () => {
    await renderPage('date-2');

    expect(screen.getByText('Ficha event-1 · date-2')).toBeInTheDocument();
  });

  it('renders the ficha without a fecha when the link names none', async () => {
    await renderPage();

    expect(screen.getByText('Ficha event-1 · sin fecha')).toBeInTheDocument();
  });

  it('takes the first fecha when `date` repeats', async () => {
    await renderPage(['date-2', 'date-3']);

    expect(screen.getByText('Ficha event-1 · date-2')).toBeInTheDocument();
  });

  it('names the page', () => {
    expect(metadata.title).toBe('Evento - DevsProject');
  });
});
