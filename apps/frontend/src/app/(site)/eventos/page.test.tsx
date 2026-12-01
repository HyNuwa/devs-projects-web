import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/events/EventsListing', () => ({
  EventsListing: () => <p>Listado de eventos</p>,
}));

import EventosPage, { metadata } from './page';

afterEach(cleanup);

describe('/eventos', () => {
  it('renders the eventos listing', () => {
    render(<EventosPage />);

    expect(screen.getByText('Listado de eventos')).toBeInTheDocument();
  });

  it('names the page', () => {
    expect(metadata.title).toBe('Eventos - DevsProject');
  });
});
