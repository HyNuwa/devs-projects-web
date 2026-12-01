import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { eventImageUrl } from '@/lib/events-client';
import type { EventCaseTarget } from '@/lib/moderation-client';

import { EventCasePreview } from './EventCasePreview';

type Target = EventCaseTarget;

const target = (overrides: Partial<Target> = {}): Target => ({
  type: 'EVENT',
  id: 'event-1',
  status: 'PUBLISHED',
  label: 'Evento',
  subject: null,
  isAnonymous: false,
  cover: '/uploads/events/event-1/0.webp',
  images: [
    { path: '/uploads/events/event-1/0.webp', position: 0 },
    { path: '/uploads/events/event-1/1.webp', position: 1 },
    { path: '/uploads/events/event-1/2.webp', position: 2 },
  ],
  isFree: false,
  priceNote: 'Bono contribución $2000',
  capacity: 40,
  audience: 'OPEN',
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
  it('shows every flyer in order, served by the API host, the first as the portada', () => {
    render(<EventCasePreview target={target()} />);

    const flyers = screen.getAllByRole('img', { name: /^Flyer/ });
    expect(flyers.map((flyer) => [flyer.getAttribute('alt'), flyer.getAttribute('src')])).toEqual([
      ['Flyer de Hackatón de invierno', eventImageUrl('/uploads/events/event-1/0.webp')],
      ['Flyer 2 de Hackatón de invierno', eventImageUrl('/uploads/events/event-1/1.webp')],
      ['Flyer 3 de Hackatón de invierno', eventImageUrl('/uploads/events/event-1/2.webp')],
    ]);
    const figures = screen.getAllByRole('figure');
    expect(figures.map((figure) => figure.textContent)).toEqual(['Portada', 'Flyer 2', 'Flyer 3']);
    expect(within(figures[0]).getByRole('img')).toBe(flyers[0]);
  });

  it('draws the generated cover for an evento without flyers', () => {
    render(<EventCasePreview target={target({ cover: null, images: [] })} />);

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

  it('shows the price note, the informative cupo and the audiencia', () => {
    render(<EventCasePreview target={target()} />);

    expect(screen.getByText('Costo').nextElementSibling).toHaveTextContent(
      'Bono contribución $2000',
    );
    expect(screen.getByText('Cupo').nextElementSibling).toHaveTextContent(
      '40 lugares · informativo, lo indica el organizador',
    );
    expect(screen.getByText('¿Para quiénes es?').nextElementSibling).toHaveTextContent(
      'Abierto a todos',
    );
  });

  it('reads «Gratis» for a free evento and leaves out an unset cupo', () => {
    render(<EventCasePreview target={target({ isFree: true, priceNote: null, capacity: null })} />);

    expect(screen.getByText('Costo').nextElementSibling).toHaveTextContent('Gratis');
    expect(screen.queryByText('Cupo')).not.toBeInTheDocument();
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
