import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/events/EventsCalendar', () => ({
  EventsCalendar: () => <p>Calendario de eventos</p>,
}));

import EventosCalendarioPage, { metadata } from './page';

afterEach(cleanup);

describe('/eventos/calendario', () => {
  it('renders the month calendar', () => {
    render(<EventosCalendarioPage />);

    expect(screen.getByText('Calendario de eventos')).toBeInTheDocument();
  });

  it('names the page', () => {
    expect(metadata.title).toBe('Calendario de eventos - DevsProject');
  });
});
