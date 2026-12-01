import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import type { EventEntry } from '@/types/events';

import { EventCard } from './EventCard';

afterEach(cleanup);

function entry(overrides: Partial<EventEntry> = {}): EventEntry {
  return {
    eventId: '6f1c2a4e-1d1b-4c55-9a51-3b8f0d2a7e10',
    dateId: 'b2e7d9a0-5c3f-4e8a-8f61-0c9d4b7a2e33',
    // Sábado 17 de octubre de 2026, 17:30 en Jujuy (UTC-3).
    startsAt: '2026-10-17T20:30:00.000Z',
    endsAt: null,
    title: 'Jornada de Programación Competitiva',
    category: 'COMPETITION',
    faculty: { id: 'faculty-fi', name: 'Facultad de Ingeniería', shortName: 'FI' },
    cover: null,
    modality: 'IN_PERSON',
    place: 'Aula 15',
    interestCount: 43,
    isFree: false,
    nearby: false,
    ...overrides,
  };
}

describe('EventCard', () => {
  it('names the verified organizer instead of the community label', () => {
    render(<EventCard entry={entry({ backing: { id: 'club', name: 'Club de Programación' } })} />);
    expect(screen.getByText(/Club de Programación · verificado/)).toBeInTheDocument();
    expect(screen.queryByText('Publicado por la comunidad')).not.toBeInTheDocument();
  });
  it('links the title to the ficha with that fecha selected', () => {
    render(<EventCard entry={entry()} />);

    const heading = screen.getByRole('heading', { name: 'Jornada de Programación Competitiva' });
    expect(heading.querySelector('a')).toHaveAttribute(
      'href',
      '/eventos/6f1c2a4e-1d1b-4c55-9a51-3b8f0d2a7e10?date=b2e7d9a0-5c3f-4e8a-8f61-0c9d4b7a2e33',
    );
  });

  it('shows the first flyer as the cover when there is one', () => {
    render(<EventCard entry={entry({ cover: '/uploads/events/flyer-competitiva.jpg' })} />);

    const flyer = screen.getByRole('img', { name: 'Flyer de Jornada de Programación Competitiva' });
    expect(flyer).toHaveAttribute(
      'src',
      'http://localhost:3001/uploads/events/flyer-competitiva.jpg',
    );
    expect(screen.queryByRole('img', { name: /Portada generada/ })).not.toBeInTheDocument();
  });

  it('shows the generated cover on the tipo color without a flyer', () => {
    render(<EventCard entry={entry({ cover: null, category: 'WORKSHOP' })} />);

    expect(screen.queryByRole('img', { name: /^Flyer de/ })).not.toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Portada generada: Jornada de Programación Competitiva' }),
    ).toHaveStyle({ backgroundColor: '#D6E5FB' });
  });

  it('shows the tipo chip on its tint and ink', () => {
    render(<EventCard entry={entry({ category: 'SPORTS_CULTURE' })} />);

    expect(screen.getByText('Deportes y cultura')).toHaveStyle({
      backgroundColor: '#D8F1E8',
      color: '#1F8F6B',
    });
  });

  it('shows «Facultad cercana» when the entry is from another facultad', () => {
    render(<EventCard entry={entry({ nearby: true })} />);

    expect(screen.getByText('Facultad cercana')).toBeInTheDocument();
  });

  it('hides «Facultad cercana» for the viewer’s facultad', () => {
    render(<EventCard entry={entry({ nearby: false })} />);

    expect(screen.queryByText('Facultad cercana')).not.toBeInTheDocument();
  });

  it('shows «Gratis» for a free evento', () => {
    render(<EventCard entry={entry({ isFree: true })} />);

    expect(screen.getByText('Gratis')).toBeInTheDocument();
  });

  it('hides «Gratis» for an evento that is not free', () => {
    render(<EventCard entry={entry({ isFree: false })} />);

    expect(screen.queryByText('Gratis')).not.toBeInTheDocument();
  });

  it('shows the facultad by its short name, with its full name', () => {
    render(<EventCard entry={entry()} />);

    expect(screen.getByText('FI')).toHaveAttribute('title', 'Facultad de Ingeniería');
  });

  it('shows the fecha and start time on the Jujuy clock', () => {
    render(<EventCard entry={entry({ startsAt: '2026-10-17T20:30:00.000Z' })} />);

    expect(screen.getByText('SÁB 17 OCT · 17:30')).toBeInTheDocument();
  });

  it('keeps the Jujuy day when the instant is already the next day in UTC', () => {
    // 01:00 UTC on Sunday 18 is 22:00 on Saturday 17 in Jujuy.
    render(<EventCard entry={entry({ startsAt: '2026-10-18T01:00:00.000Z' })} />);

    expect(screen.getByText('SÁB 17 OCT · 22:00')).toBeInTheDocument();
  });

  it('shows the place of an in-person evento', () => {
    render(<EventCard entry={entry({ modality: 'IN_PERSON', place: 'Aula 15' })} />);

    expect(screen.getByText('Aula 15')).toBeInTheDocument();
    expect(screen.queryByText('Virtual')).not.toBeInTheDocument();
  });

  it('shows «Virtual» instead of a place for a Virtual evento', () => {
    render(<EventCard entry={entry({ modality: 'VIRTUAL', place: null })} />);

    expect(screen.getByText('Virtual')).toBeInTheDocument();
  });

  it('shows the place of a Hybrid evento', () => {
    render(<EventCard entry={entry({ modality: 'HYBRID', place: 'Auditorio' })} />);

    expect(screen.getByText('Auditorio')).toBeInTheDocument();
    expect(screen.queryByText('Virtual')).not.toBeInTheDocument();
  });

  it('counts one Me interesa in the singular', () => {
    render(<EventCard entry={entry({ interestCount: 1 })} />);

    expect(screen.getByText('1 interesado')).toBeInTheDocument();
  });

  it('counts several Me interesa in the plural', () => {
    render(<EventCard entry={entry({ interestCount: 43 })} />);

    expect(screen.getByText('43 interesados')).toBeInTheDocument();
  });

  it('shows no count when nobody marked Me interesa', () => {
    render(<EventCard entry={entry({ interestCount: 0 })} />);

    expect(screen.queryByText(/interesad/)).not.toBeInTheDocument();
  });
});
