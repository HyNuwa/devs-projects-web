import { fiUnju } from '@/test/institutions';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getGroupedSuggestions } from '@/lib/discovery-client';
import { HomeHero } from './HomeHero';

const push = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
}));

vi.mock('@/lib/discovery-client', () => ({
  getGroupedSuggestions: vi.fn(),
}));

afterEach(cleanup);

describe('HomeHero', () => {
  beforeEach(() => {
    push.mockReset();
    vi.mocked(getGroupedSuggestions).mockReset();
  });

  it('keeps the search task and resource shortcuts ahead of supporting content', () => {
    render(<HomeHero />);

    expect(screen.getByRole('heading', { name: /tu mochila de estudio/i })).toBeInTheDocument();
    expect(screen.getByRole('search', { name: /buscar recursos académicos/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /parciales/i })).toHaveAttribute(
      'href',
      '/buscar?resourceType=PARCIAL',
    );
    expect(screen.getByRole('link', { name: /finales/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /apuntes/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /resúmenes/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /experiencias/i })).toHaveAttribute(
      'href',
      '/experiencias',
    );
  });

  it('shows the concept hero: two-line title and the blue cat, not the old pixel art', () => {
    render(<HomeHero />);

    const title = screen.getByRole('heading', { level: 1 });
    expect(title).toHaveTextContent('Tu mochila de estudio.');
    expect(title.querySelector('br')).not.toBeNull();
    const art = screen.getByRole('img', { name: /el gato de devsproject/i });
    expect(art.getAttribute('src')).toContain('hero-mochila');
    expect(screen.queryByRole('img', { name: /pixel art/i })).not.toBeInTheDocument();
  });

  it('renders real grouped suggestions with materias before recursos', async () => {
    const user = userEvent.setup();
    vi.mocked(getGroupedSuggestions).mockResolvedValue({
      subjects: [
        { kind: 'SUBJECT', id: 'subject-1', name: 'Álgebra I', code: 'ALG-1', faculty: fiUnju },
      ],
      materials: [
        {
          kind: 'MATERIAL',
          id: 'material-1',
          title: 'Parcial resuelto de matrices',
          resourceType: 'PARCIAL',
          subject: { id: 'subject-1', name: 'Álgebra I', code: 'ALG-1' },
        },
      ],
    });
    render(<HomeHero />);

    const input = screen.getByRole('searchbox', { name: /buscá materia/i });
    await user.click(input);
    await user.type(input, 'álgebra');

    await waitFor(() => expect(getGroupedSuggestions).toHaveBeenCalledWith({ q: 'álgebra' }));
    const subjectHeading = screen.getByRole('heading', { name: 'Materias' });
    const subjectGroup = subjectHeading.closest('section');

    expect(subjectGroup).not.toBeNull();
    expect(subjectGroup?.parentElement).toHaveClass('grid-cols-1');
    expect(within(subjectGroup!).getByRole('link')).toHaveAttribute(
      'href',
      '/buscar?q=%C3%81lgebra+I&subjectId=subject-1',
    );
    expect(screen.getByRole('link', { name: /parcial resuelto de matrices/i })).toHaveTextContent(
      /recurso · parcial · álgebra i/i,
    );

    const resourceHeading = screen.getByRole('heading', { name: 'Recursos' });
    expect(subjectHeading.compareDocumentPosition(resourceHeading)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  // openspec events/discovery «Eventos in search»: the suggestions hold an Eventos group too.
  it('suggests matching eventos after the recursos, each linking to its ficha', async () => {
    const user = userEvent.setup();
    vi.mocked(getGroupedSuggestions).mockResolvedValue({
      subjects: [],
      materials: [],
      events: [
        {
          kind: 'EVENT',
          id: 'event-1',
          title: 'Jornada de Programación Competitiva',
          category: 'COMPETITION',
          faculty: { id: 'faculty-fi', name: 'Facultad de Ingeniería', shortName: 'FI' },
          nextDate: { id: 'date-2', startsAt: '2026-12-05T20:30:00.000Z', endsAt: null },
        },
      ],
    });
    render(<HomeHero />);

    const input = screen.getByRole('searchbox', { name: /buscá materia/i });
    await user.click(input);
    await user.type(input, 'programación');

    const eventsHeading = await screen.findByRole('heading', { name: 'Eventos' });
    const group = eventsHeading.closest('section')!;
    const link = within(group).getByRole('link');
    expect(link).toHaveAttribute('href', '/eventos/event-1?date=date-2');
    expect(link).toHaveTextContent('Jornada de Programación Competitiva');
    expect(link).toHaveTextContent('Evento · Competencia · SÁB 5 DIC · 17:30');
    expect(
      screen.getByRole('heading', { name: 'Recursos' }).compareDocumentPosition(eventsHeading),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.queryByText(/no encontramos coincidencias/i)).not.toBeInTheDocument();
  });

  it('shows no Eventos group in the suggestions when no evento matches', async () => {
    const user = userEvent.setup();
    vi.mocked(getGroupedSuggestions).mockResolvedValue({
      subjects: [
        { kind: 'SUBJECT', id: 'subject-1', name: 'Álgebra I', code: 'ALG-1', faculty: fiUnju },
      ],
      materials: [],
      events: [],
    });
    render(<HomeHero />);

    const input = screen.getByRole('searchbox', { name: /buscá materia/i });
    await user.click(input);
    await user.type(input, 'álgebra');

    expect(await screen.findByRole('heading', { name: 'Materias' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Eventos' })).not.toBeInTheDocument();
  });

  it('keeps a no-match query visible for revision', async () => {
    const user = userEvent.setup();
    vi.mocked(getGroupedSuggestions).mockResolvedValue({ subjects: [], materials: [] });
    render(<HomeHero />);

    const input = screen.getByRole('searchbox', { name: /buscá materia/i });
    await user.click(input);
    await user.type(input, 'sin coincidencias');

    expect(await screen.findByText(/no encontramos coincidencias/i)).toBeInTheDocument();
    expect(input).toHaveValue('sin coincidencias');
  });

  it('navigates to the URL-backed search on submit', async () => {
    const user = userEvent.setup();
    render(<HomeHero />);

    await user.type(screen.getByRole('searchbox', { name: /buscá materia/i }), 'grafos');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));

    expect(push).toHaveBeenCalledWith('/buscar?q=grafos');
  });

  it('removes outdated suggestions immediately when the query changes and closes on Escape', async () => {
    const user = userEvent.setup();
    vi.mocked(getGroupedSuggestions).mockResolvedValue({
      subjects: [
        { kind: 'SUBJECT', id: 'subject-1', name: 'Álgebra I', code: 'ALG-1', faculty: fiUnju },
      ],
      materials: [],
    });
    render(<HomeHero />);
    const input = screen.getByRole('searchbox', { name: /buscá materia/i });
    await user.type(input, 'álgebra');
    await screen.findByRole('link', { name: /álgebra i/i });
    vi.mocked(getGroupedSuggestions).mockImplementation(() => new Promise(() => {}));

    await user.clear(input);
    await user.type(input, 'física');
    expect(screen.queryByRole('link', { name: /álgebra i/i })).not.toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByLabelText('Sugerencias de búsqueda')).not.toBeInTheDocument();
    expect(input).toHaveFocus();
  });
});
