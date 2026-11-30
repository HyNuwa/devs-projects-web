import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { eventImageUrl } from '@/lib/events-client';
import type { EventCaseTarget } from '@/lib/moderation-client';

import { EventCasePreview } from './EventCasePreview';

const target = (overrides: Partial<EventCaseTarget> = {}): EventCaseTarget => ({
  type: 'EVENT',
  id: 'event-1',
  status: 'PUBLISHED',
  label: 'Evento',
  subject: null,
  isAnonymous: false,
  cover: '/uploads/events/event-1/0.webp',
  title: 'Hackatón de invierno',
  description: 'Dos días para armar un proyecto en equipo con mentores de la facultad.',
  category: 'COMPETITION',
  modality: 'IN_PERSON',
  place: 'Aula Magna',
  onlineUrl: null,
  registrationUrl: 'https://forms.example.com/hackaton',
  faculty: { id: 'fac-fi', name: 'Facultad de Ingeniería', shortName: 'FI' },
  dates: [
    { startsAt: '2025-03-14T22:00:00.000Z', endsAt: null },
    { startsAt: '2026-12-05T20:30:00.000Z', endsAt: '2026-12-05T23:00:00.000Z' },
    { startsAt: '2026-12-12T13:00:00.000Z', endsAt: null },
  ],
  ...overrides,
});

afterEach(cleanup);

describe('EventCasePreview', () => {
  it('shows the flyer cover, served by the API host', () => {
    render(<EventCasePreview target={target()} />);

    expect(screen.getByRole('img', { name: 'Flyer de Hackatón de invierno' })).toHaveAttribute(
      'src',
      eventImageUrl('/uploads/events/event-1/0.webp'),
    );
  });

  it('draws the generated cover for an evento without flyers', () => {
    render(<EventCasePreview target={target({ cover: null })} />);

    expect(
      screen.getByRole('img', { name: 'Portada generada: Hackatón de invierno' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /^Flyer/ })).not.toBeInTheDocument();
  });

  it('shows the tipo, facultad, place and description', () => {
    render(<EventCasePreview target={target()} />);

    expect(screen.getByText('Competencia')).toBeInTheDocument();
    expect(screen.getByText('Facultad de Ingeniería')).toBeInTheDocument();
    expect(screen.getByText('Aula Magna')).toBeInTheDocument();
    expect(
      screen.getByText('Dos días para armar un proyecto en equipo con mentores de la facultad.'),
    ).toBeInTheDocument();
  });

  it('lists every fecha on the Jujuy clock, past ones included, in order', () => {
    render(<EventCasePreview target={target()} />);

    expect(
      within(screen.getByRole('list', { name: 'Fechas' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['VIE 14 MAR · 19:00', 'SÁB 5 DIC · 17:30 – 20:00', 'SÁB 12 DIC · 10:00']);
  });

  it('reads «Virtual» as the place of a virtual evento', () => {
    render(
      <EventCasePreview
        target={target({
          modality: 'VIRTUAL',
          place: null,
          onlineUrl: 'https://meet.example.com/hackaton',
        })}
      />,
    );

    expect(screen.getByText('Virtual')).toBeInTheDocument();
  });

  it('shows both links as plain text, never as something to open', () => {
    const urls = ['https://meet.example.com/hackaton', 'https://forms.example.com/hackaton'];
    const { container } = render(
      <EventCasePreview target={target({ modality: 'HYBRID', onlineUrl: urls[0] })} />,
    );

    for (const url of urls) {
      expect(screen.getByText(url).closest('a, button')).toBeNull();
    }
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(container.querySelector('iframe, embed, object')).toBeNull();
  });
});
