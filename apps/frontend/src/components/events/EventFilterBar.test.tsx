import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EventFilterBar } from './EventFilterBar';
import { NO_LISTING_FILTERS } from './listing-filters';

afterEach(cleanup);

const filters = { ...NO_LISTING_FILTERS, when: 'week' as const, free: true };

function renderBar(view: 'list' | 'calendar') {
  render(
    <EventFilterBar
      filters={filters}
      hasFaculty={false}
      onApply={vi.fn()}
      onApplyNeedingSession={vi.fn()}
      view={view}
    />,
  );
}

describe('EventFilterBar view toggle', () => {
  it('links the listing to the calendar with the same filters', () => {
    renderBar('list');

    expect(screen.getByRole('link', { name: 'Calendario' })).toHaveAttribute(
      'href',
      '/eventos/calendario?when=week&free=true',
    );
    expect(screen.queryByRole('link', { name: 'Lista' })).not.toBeInTheDocument();
  });

  it('links the calendar to the listing with the same filters', () => {
    renderBar('calendar');

    expect(screen.getByRole('link', { name: 'Lista' })).toHaveAttribute(
      'href',
      '/eventos?when=week&free=true',
    );
    expect(screen.queryByRole('link', { name: 'Calendario' })).not.toBeInTheDocument();
  });
});
