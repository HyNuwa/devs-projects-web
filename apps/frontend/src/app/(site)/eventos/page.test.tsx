import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { connectionMock } = vi.hoisted(() => ({
  connectionMock: vi.fn<() => Promise<void>>(),
}));

vi.mock('next/server', () => ({
  connection: connectionMock,
}));

vi.mock('@/components/events/EventsListing', () => ({
  EventsListing: () => <p>Listado de eventos</p>,
}));

import EventosPage, { metadata } from './page';

beforeEach(() => {
  connectionMock.mockReset();
  connectionMock.mockResolvedValue(undefined);
});

afterEach(cleanup);

describe('/eventos', () => {
  it('opts into dynamic rendering with connection() before rendering EventsListing', async () => {
    render(await EventosPage());

    expect(connectionMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Listado de eventos')).toBeInTheDocument();
  });

  it('names the page', () => {
    expect(metadata.title).toBe('Eventos - DevsProject');
  });
});
