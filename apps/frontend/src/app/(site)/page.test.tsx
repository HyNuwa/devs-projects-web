import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import Home from './page';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

// Each block is covered by its own test; here only the concept's order counts.
const { stub } = vi.hoisted(() => ({
  stub: (title: string) => () => (
    <section aria-label={title}>
      <h2>{title}</h2>
    </section>
  ),
}));
vi.mock('@/components/home/HomeHero', () => ({ HomeHero: stub('Tu mochila de estudio') }));
vi.mock('@/components/home/RecentResources', () => ({
  RecentResources: stub('Recursos recientes'),
}));
vi.mock('@/components/events/UpcomingEventsBlock', () => ({
  UpcomingEventsBlock: stub('Próximamente en la FI'),
}));
vi.mock('@/components/home/HomeExperiences', () => ({
  HomeExperiences: stub('Experiencias de estudiantes'),
}));
vi.mock('@/components/home/HomeClassifieds', () => ({
  HomeClassifieds: stub('Entre estudiantes'),
}));
vi.mock('@/components/home/HomeTutoring', () => ({
  HomeTutoring: stub('Tutorías entre estudiantes'),
}));
vi.mock('@/components/home/HomeUploadPrompt', () => ({
  HomeUploadPrompt: stub('¿Tenés algo que te hubiera servido?'),
}));
vi.mock('@/components/home/HomeStatsBand', () => ({
  HomeStatsBand: stub('La comunidad en números'),
}));

afterEach(cleanup);

describe('Portada (/)', () => {
  // The concept's «Main» order; the events block keeps its place after the resources
  // (openspec events/discovery «Portada block»).
  it('composes the sections in the concept order', () => {
    render(<Home />);

    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Tu mochila de estudio',
      'Recursos recientes',
      'Próximamente en la FI',
      'Experiencias de estudiantes',
      'Entre estudiantes',
      'Tutorías entre estudiantes',
      '¿Tenés algo que te hubiera servido?',
      'La comunidad en números',
    ]);
  });
});
