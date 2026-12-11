import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { resetUbicacionStore, UBICACION_STORAGE_KEY } from '@/stores/ubicacionStore';
import type { EventEntry, EventMonth } from '@/types/events';

import { EventsCalendar } from './EventsCalendar';

/** The URL as `next/navigation` holds it; `replace` and `push` move it like the router does. */
const nav = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const state = { params: new URLSearchParams() };
  return {
    listeners,
    state,
    go(href: string) {
      state.params = new URLSearchParams(href.split('?')[1] ?? '');
      for (const listener of listeners) listener();
    },
    push: vi.fn(),
    replace: vi.fn(),
  };
});

vi.mock('next/navigation', async () => {
  const { useSyncExternalStore } = await import('react');
  const subscribe = (listener: () => void) => {
    nav.listeners.add(listener);
    return () => nav.listeners.delete(listener);
  };
  return {
    usePathname: () => '/eventos/calendario',
    useRouter: () => ({ push: nav.push, replace: nav.replace }),
    useSearchParams: () => useSyncExternalStore(subscribe, () => nav.state.params),
  };
});

vi.mock('@/lib/api', () => ({ api: { get: vi.fn() } }));

/** Wednesday 18 November 2026, 12:00 in Jujuy. */
const NOW = new Date('2026-11-18T15:00:00.000Z');

function entry(n: number, overrides: Partial<EventEntry> = {}): EventEntry {
  return {
    eventId: `event-${n}`,
    dateId: `date-${n}`,
    startsAt: '2026-11-25T20:30:00.000Z',
    endsAt: null,
    title: `Evento ${n}`,
    category: 'TALK',
    faculty: { id: 'faculty-fi', name: 'Facultad de Ingeniería', shortName: 'FI' },
    cover: null,
    modality: 'IN_PERSON',
    place: 'Aula 15',
    interestCount: 0,
    isFree: false,
    nearby: false,
    ...overrides,
  };
}

const monthOf = (month: string, days: EventMonth['days'] = [], truncated = false): EventMonth => ({
  month,
  days,
  truncated,
});

const TRUNCATED_NOTE =
  'Este mes tiene más fechas de las que se pueden mostrar. Usá los filtros para ver menos.';

/** Answers each `GET /events/month` request by its exact path; any other path is an error. */
function serve(months: Record<string, EventMonth | Error>) {
  vi.mocked(api.get).mockImplementation(async (path: string) => {
    if (path === '/users/me/study-plans') return { data: [] };
    const month = months[path];
    if (month instanceof Error) throw month;
    if (month) return { data: month };
    throw new Error(`Unexpected request: ${path}`);
  });
}

/** The paths of every `GET /events/month` request, in order. */
const monthRequests = () =>
  vi
    .mocked(api.get)
    .mock.calls.map(([path]) => path)
    .filter((path) => path.startsWith('/events/month'));

function openAt(search: string) {
  nav.go(`/eventos/calendario${search}`);
}

function rememberDeviceFaculty() {
  localStorage.setItem(
    UBICACION_STORAGE_KEY,
    JSON.stringify({
      universityId: 'university-1',
      universityShortName: 'UNJU',
      facultyId: 'faculty-fi',
      facultyShortName: 'FI',
    }),
  );
}

const chip = (name: string | RegExp) =>
  within(screen.getByRole('group', { name: 'Filtros' })).getByRole('button', { name });
const dayCell = (name: string) => screen.getByRole('cell', { name });
const cellLabels = (row: HTMLElement) =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.getAttribute('aria-label') ?? '');
const linkNames = (container: HTMLElement) =>
  within(container)
    .queryAllByRole('link')
    .map((link) => link.textContent);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  nav.state.params = new URLSearchParams();
  nav.push.mockReset();
  nav.replace.mockReset().mockImplementation((href: string) => nav.go(href));
  vi.mocked(api.get).mockReset();
  localStorage.clear();
  resetUbicacionStore();
  useAuthStore.setState({ isLoading: false, user: null });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  useAuthStore.setState({ isLoading: true, user: null });
});

describe('EventsCalendar (/eventos/calendario)', () => {
  it('selects a day into a real-data side panel and clears it for an empty day', async () => {
    serve({
      '/events/month?month=2026-11': monthOf('2026-11', [
        { date: '2026-11-25', entries: [entry(1)] },
      ]),
    });
    const user = userEvent.setup();
    render(<EventsCalendar />);
    await screen.findByRole('table', { name: 'Noviembre 2026' });
    await user.click(screen.getByRole('button', { name: 'Seleccionar 25 de noviembre' }));
    const panel = screen.getByRole('complementary', { name: 'Eventos del día' });
    expect(
      within(panel).getByRole('heading', { name: 'Miércoles 25 de noviembre' }),
    ).toBeInTheDocument();
    expect(within(panel).getByRole('link', { name: 'Evento 1' })).toHaveAttribute(
      'href',
      '/eventos/event-1?date=date-1',
    );
    await user.click(screen.getByRole('button', { name: 'Seleccionar 26 de noviembre' }));
    expect(within(panel).getByText('No hay eventos para este día.')).toBeInTheDocument();
    expect(within(panel).queryByRole('link', { name: 'Evento 1' })).not.toBeInTheDocument();
  });

  describe('the month grid', () => {
    it('starts on the current Jujuy month, in weeks from Monday, with today marked', async () => {
      serve({ '/events/month?month=2026-11': monthOf('2026-11') });

      render(<EventsCalendar />);

      const grid = await screen.findByRole('table', { name: 'Noviembre 2026' });
      expect(screen.getByRole('heading', { level: 2, name: 'Noviembre 2026' })).toBeInTheDocument();
      expect(
        within(grid)
          .getAllByRole('columnheader')
          .map((header) => header.textContent),
      ).toEqual(['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM']);
      const [, firstWeek, ...otherWeeks] = within(grid).getAllByRole('row');
      // 1 November 2026 is a Sunday.
      expect(cellLabels(firstWeek)).toEqual(['', '', '', '', '', '', '1 de noviembre, ya pasó']);
      expect(otherWeeks).toHaveLength(5);
      expect(cellLabels(otherWeeks[4])).toEqual(['30 de noviembre', '', '', '', '', '', '']);
      expect(within(grid).getAllByRole('cell', { name: /de noviembre/ })).toHaveLength(30);
      expect(dayCell('18 de noviembre, hoy')).toHaveAttribute('aria-current', 'date');
      expect(dayCell('17 de noviembre, ya pasó')).not.toHaveAttribute('aria-current');
      expect(dayCell('19 de noviembre')).not.toHaveAttribute('aria-current');
      expect(monthRequests()).toEqual(['/events/month?month=2026-11']);
    });

    it('reads the current month when the URL month is not one', async () => {
      openAt('?month=2026-13');
      serve({ '/events/month?month=2026-11': monthOf('2026-11') });

      render(<EventsCalendar />);

      await screen.findByRole('table', { name: 'Noviembre 2026' });
      expect(monthRequests()).toEqual(['/events/month?month=2026-11']);
    });

    it('places a fecha on the Jujuy day the API groups it in, not its UTC day', async () => {
      serve({
        '/events/month?month=2026-11': monthOf('2026-11', [
          {
            date: '2026-11-20',
            entries: [
              entry(7, { title: 'Peña de fin de año', startsAt: '2026-11-21T01:00:00.000Z' }),
            ],
          },
        ]),
      });

      render(<EventsCalendar />);

      await screen.findByRole('table', { name: 'Noviembre 2026' });
      expect(linkNames(dayCell('20 de noviembre'))).toEqual(['Peña de fin de año']);
      expect(linkNames(dayCell('21 de noviembre'))).toEqual([]);
    });
  });

  describe('previous and next', () => {
    it('moves the month in the URL, keeps the filters and asks for each month', async () => {
      openAt('?free=true');
      serve({
        '/events/month?month=2026-11&free=true': monthOf('2026-11'),
        '/events/month?month=2026-10&free=true': monthOf('2026-10'),
        '/events/month?month=2026-12&free=true': monthOf('2026-12'),
        '/events/month?month=2027-01&free=true': monthOf('2027-01'),
      });
      const user = userEvent.setup();
      render(<EventsCalendar />);
      await screen.findByRole('table', { name: 'Noviembre 2026' });

      await user.click(screen.getByRole('button', { name: 'Mes anterior' }));
      await screen.findByRole('table', { name: 'Octubre 2026' });
      await user.click(screen.getByRole('button', { name: 'Mes siguiente' }));
      await screen.findByRole('table', { name: 'Noviembre 2026' });
      await user.click(screen.getByRole('button', { name: 'Mes siguiente' }));
      await screen.findByRole('table', { name: 'Diciembre 2026' });
      await user.click(screen.getByRole('button', { name: 'Mes siguiente' }));
      await screen.findByRole('table', { name: 'Enero 2027' });

      expect(nav.replace.mock.calls).toEqual([
        ['/eventos/calendario?month=2026-10&free=true', { scroll: false }],
        ['/eventos/calendario?month=2026-11&free=true', { scroll: false }],
        ['/eventos/calendario?month=2026-12&free=true', { scroll: false }],
        ['/eventos/calendario?month=2027-01&free=true', { scroll: false }],
      ]);
      expect(monthRequests()).toEqual([
        '/events/month?month=2026-11&free=true',
        '/events/month?month=2026-10&free=true',
        '/events/month?month=2026-11&free=true',
        '/events/month?month=2026-12&free=true',
        '/events/month?month=2027-01&free=true',
      ]);
      expect(chip('Gratis')).toHaveAttribute('aria-pressed', 'true');
    });

    it('shows the fechas of the previous month, dimmed because they passed (Earlier month)', async () => {
      serve({
        '/events/month?month=2026-11': monthOf('2026-11'),
        '/events/month?month=2026-10': monthOf('2026-10', [
          {
            date: '2026-10-17',
            entries: [
              entry(1, {
                title: 'Jornada de Programación Competitiva',
                category: 'COMPETITION',
                startsAt: '2026-10-17T20:30:00.000Z',
              }),
            ],
          },
        ]),
      });
      const user = userEvent.setup();
      render(<EventsCalendar />);
      await screen.findByRole('table', { name: 'Noviembre 2026' });

      await user.click(screen.getByRole('button', { name: 'Mes anterior' }));

      const grid = await screen.findByRole('table', { name: 'Octubre 2026' });
      const [, firstWeek] = within(grid).getAllByRole('row');
      // 1 October 2026 is a Thursday.
      expect(cellLabels(firstWeek)).toEqual([
        '',
        '',
        '',
        '1 de octubre, ya pasó',
        '2 de octubre, ya pasó',
        '3 de octubre, ya pasó',
        '4 de octubre, ya pasó',
      ]);
      expect(within(grid).getAllByRole('cell', { name: /de octubre, ya pasó$/ })).toHaveLength(31);
      const day = dayCell('17 de octubre, ya pasó');
      expect(
        within(day).getByRole('link', { name: 'Jornada de Programación Competitiva' }),
      ).toHaveAttribute('href', '/eventos/event-1?date=date-1');
    });
  });

  describe('a busy day', () => {
    it('shows 2 titles with category dots and «Ver todo el día», which lists all 4 (Busy day)', async () => {
      serve({
        '/events/month?month=2026-11': monthOf('2026-11', [
          {
            date: '2026-11-25',
            entries: [
              entry(1, { title: 'Charla de IA', startsAt: '2026-11-25T12:00:00.000Z' }),
              entry(2, {
                title: 'Taller de Git',
                category: 'WORKSHOP',
                startsAt: '2026-11-25T17:30:00.000Z',
              }),
              entry(3, {
                title: 'Cine debate',
                category: 'SPORTS_CULTURE',
                startsAt: '2026-11-25T22:00:00.000Z',
              }),
              entry(4, {
                title: 'Consulta de Álgebra',
                category: 'GROUP_TUTORING',
                startsAt: '2026-11-25T23:30:00.000Z',
              }),
            ],
          },
          { date: '2026-11-26', entries: [entry(5), entry(6)] },
        ]),
      });
      const user = userEvent.setup();
      render(<EventsCalendar />);
      await screen.findByRole('table', { name: 'Noviembre 2026' });

      const busy = dayCell('25 de noviembre');
      expect(linkNames(busy)).toEqual(['Charla de IA', 'Taller de Git']);
      expect(within(busy).getByRole('link', { name: 'Taller de Git' })).toHaveAttribute(
        'href',
        '/eventos/event-2?date=date-2',
      );
      expect(
        within(busy).getByRole('link', { name: 'Taller de Git' }).querySelector('span'),
      ).toHaveStyle({ backgroundColor: '#0050D0' });
      expect(
        within(busy).getByRole('link', { name: 'Charla de IA' }).querySelector('span'),
      ).toHaveStyle({ backgroundColor: '#5B4B8A' });
      const twoFechas = dayCell('26 de noviembre');
      expect(linkNames(twoFechas)).toEqual(['Evento 5', 'Evento 6']);
      expect(
        within(twoFechas).queryByRole('button', { name: 'Ver todo el día' }),
      ).not.toBeInTheDocument();

      await user.click(within(busy).getByRole('button', { name: 'Ver todo el día' }));

      const dialog = await screen.findByRole('dialog', { name: 'Miércoles 25 de noviembre' });
      expect(linkNames(dialog)).toEqual([
        'Charla de IA',
        'Taller de Git',
        'Cine debate',
        'Consulta de Álgebra',
      ]);
      expect(within(dialog).getByRole('link', { name: 'Consulta de Álgebra' })).toHaveAttribute(
        'href',
        '/eventos/event-4?date=date-4',
      );
      const rows = within(dialog).getAllByRole('listitem');
      expect(rows.map((row) => within(row).getByText(/^\d\d:\d\d$/).textContent)).toEqual([
        '09:00',
        '14:30',
        '19:00',
        '20:30',
      ]);
    });
  });

  describe('filters', () => {
    it('forwards the URL filters and the device facultad to the month request', async () => {
      rememberDeviceFaculty();
      openAt('?month=2026-11&category=TALK&category=WORKSHOP&time=night&free=true');
      serve({
        '/events/month?month=2026-11&category=TALK&category=WORKSHOP&time=night&free=true&faculty=faculty-fi':
          monthOf('2026-11'),
        '/events/month?month=2026-11&category=TALK&category=WORKSHOP&time=night&free=true&mine=true&faculty=faculty-fi':
          monthOf('2026-11'),
      });
      const user = userEvent.setup();
      render(<EventsCalendar />);
      await screen.findByRole('table', { name: 'Noviembre 2026' });
      expect(chip(/^Tipo/)).toHaveTextContent('Tipo · 2');
      expect(chip(/^Horario/)).toHaveTextContent('Horario · Noche');

      await user.click(chip('Mi facultad'));

      await screen.findByRole('table', { name: 'Noviembre 2026' });
      expect(nav.replace.mock.calls).toEqual([
        [
          '/eventos/calendario?month=2026-11&category=TALK&category=WORKSHOP&time=night&free=true&mine=true',
          { scroll: false },
        ],
      ]);
      expect(monthRequests()).toEqual([
        '/events/month?month=2026-11&category=TALK&category=WORKSHOP&time=night&free=true&faculty=faculty-fi',
        '/events/month?month=2026-11&category=TALK&category=WORKSHOP&time=night&free=true&mine=true&faculty=faculty-fi',
      ]);
    });

    it('keeps an unset month unset when a filter changes', async () => {
      serve({
        '/events/month?month=2026-11': monthOf('2026-11'),
        '/events/month?month=2026-11&when=weekend': monthOf('2026-11'),
      });
      const user = userEvent.setup();
      render(<EventsCalendar />);
      await screen.findByRole('table', { name: 'Noviembre 2026' });

      await user.click(chip('Fin de semana'));

      expect(nav.replace.mock.calls).toEqual([
        ['/eventos/calendario?when=weekend', { scroll: false }],
      ]);
      await screen.findByRole('table', { name: 'Noviembre 2026' });
      expect(monthRequests()).toEqual([
        '/events/month?month=2026-11',
        '/events/month?month=2026-11&when=weekend',
      ]);
    });

    it('sends a signed-out visitor to sign in and back on the calendar with Guardados', async () => {
      openAt('?month=2026-10&free=true');
      serve({ '/events/month?month=2026-10&free=true': monthOf('2026-10') });
      const user = userEvent.setup();
      render(<EventsCalendar />);
      await screen.findByRole('table', { name: 'Octubre 2026' });

      await user.click(chip('Guardados'));
      await user.click(screen.getByRole('button', { name: 'Me interesan' }));

      expect(nav.push.mock.calls).toEqual([
        [
          '/auth/login?redirect=%2Feventos%2Fcalendario%3Fmonth%3D2026-10%26free%3Dtrue%26saved%3Dtrue',
        ],
        [
          '/auth/login?redirect=%2Feventos%2Fcalendario%3Fmonth%3D2026-10%26free%3Dtrue%26interested%3Dtrue',
        ],
      ]);
      expect(nav.replace).not.toHaveBeenCalled();
      expect(monthRequests()).toEqual(['/events/month?month=2026-10&free=true']);
    });

    it('asks a signed-out visitor who opens Guardados to sign in, without a request', async () => {
      openAt('?saved=true');
      serve({});

      render(<EventsCalendar />);

      const prompt = await screen.findByRole('region', {
        name: 'Iniciá sesión para ver tus guardados',
      });
      expect(within(prompt).getByRole('link', { name: 'Iniciar sesión' })).toHaveAttribute(
        'href',
        '/auth/login?redirect=%2Feventos%2Fcalendario%3Fsaved%3Dtrue',
      );
      expect(monthRequests()).toEqual([]);
    });

    it('offers to clear the filters when they leave the month empty, keeping the month', async () => {
      openAt('?month=2026-12&free=true');
      serve({
        '/events/month?month=2026-12&free=true': monthOf('2026-12'),
        '/events/month?month=2026-12': monthOf('2026-12', [
          { date: '2026-12-05', entries: [entry(1, { startsAt: '2026-12-05T20:30:00.000Z' })] },
        ]),
      });
      const user = userEvent.setup();
      render(<EventsCalendar />);
      await screen.findByRole('table', { name: 'Diciembre 2026' });
      expect(screen.getByText('No hay eventos con estos filtros en este mes.')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }));

      expect(nav.replace.mock.calls).toEqual([
        ['/eventos/calendario?month=2026-12', { scroll: false }],
      ]);
      expect(
        await within(await screen.findByRole('table', { name: 'Diciembre 2026' })).findByRole(
          'link',
          { name: 'Evento 1' },
        ),
      ).toBeInTheDocument();
      expect(
        screen.queryByText('No hay eventos con estos filtros en este mes.'),
      ).not.toBeInTheDocument();
    });
  });

  describe('month over the cap', () => {
    it('«Month over the cap»: shows the fechas the API returns and says the month has more', async () => {
      serve({
        '/events/month?month=2026-11': monthOf(
          '2026-11',
          [{ date: '2026-11-25', entries: [entry(1)] }],
          true,
        ),
      });

      render(<EventsCalendar />);

      await screen.findByRole('table', { name: 'Noviembre 2026' });
      expect(screen.getByText(TRUNCATED_NOTE)).toBeInTheDocument();
      expect(linkNames(dayCell('25 de noviembre'))).toEqual(['Evento 1']);
    });

    it('says nothing about a cap when the month is complete', async () => {
      serve({
        '/events/month?month=2026-11': monthOf('2026-11', [
          { date: '2026-11-25', entries: [entry(1)] },
        ]),
      });

      render(<EventsCalendar />);

      await screen.findByRole('table', { name: 'Noviembre 2026' });
      expect(linkNames(dayCell('25 de noviembre'))).toEqual(['Evento 1']);
      expect(screen.queryByText(TRUNCATED_NOTE)).not.toBeInTheDocument();
    });
  });

  it('shows an error with a retry when the month fails', async () => {
    serve({ '/events/month?month=2026-11': new Error('network') });
    const user = userEvent.setup();
    render(<EventsCalendar />);

    expect(
      await screen.findByRole('heading', { name: 'No pudimos cargar el calendario' }),
    ).toBeInTheDocument();
    serve({ '/events/month?month=2026-11': monthOf('2026-11') });
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('table', { name: 'Noviembre 2026' })).toBeInTheDocument();
    expect(monthRequests()).toEqual(['/events/month?month=2026-11', '/events/month?month=2026-11']);
  });
});
