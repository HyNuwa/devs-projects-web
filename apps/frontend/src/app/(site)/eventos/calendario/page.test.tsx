import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { connectionMock } = vi.hoisted(() => ({
  connectionMock: vi.fn<() => Promise<void>>(),
}));

vi.mock('next/server', () => ({
  connection: connectionMock,
}));

vi.mock('@/components/events/EventsCalendar', () => ({
  EventsCalendar: () => <p>Calendario de eventos</p>,
}));

import EventosCalendarioPage, { metadata } from './page';

beforeEach(() => {
  connectionMock.mockReset();
  connectionMock.mockResolvedValue(undefined);
});

afterEach(cleanup);

describe('/eventos/calendario', () => {
  it('opts into dynamic rendering with connection() before rendering EventsCalendar', async () => {
    render(await EventosCalendarioPage());

    expect(connectionMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Calendario de eventos')).toBeInTheDocument();
  });

  it('names the page', () => {
    expect(metadata.title).toBe('Calendario de eventos - DevsProject');
  });
});
