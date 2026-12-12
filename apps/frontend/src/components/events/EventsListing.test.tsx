import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '@/lib/api';
import type { DeclaredCareer } from '@/lib/study-plans-client';
import { useAuthStore } from '@/stores/authStore';
import { resetUbicacionStore, UBICACION_STORAGE_KEY } from '@/stores/ubicacionStore';
import type { User } from '@/types/auth';
import type { EventEntry } from '@/types/events';

import { EventsListing } from './EventsListing';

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
    usePathname: () => '/eventos',
    useRouter: () => ({ push: nav.push, replace: nav.replace }),
    useSearchParams: () => useSyncExternalStore(subscribe, () => nav.state.params),
  };
});

vi.mock('@/lib/api', () => ({ api: { get: vi.fn() } }));

const student: User = {
  id: 'user-1',
  username: 'ana',
  email: 'ana@example.com',
  role: 'USER',
  displayName: 'Ana',
  bio: null,
  avatarUrl: null,
  emailVerified: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const fiCareer: DeclaredCareer = {
  careerId: 'career-inf',
  status: 'ACTIVE',
  declaredAt: '2026-02-01T00:00:00.000Z',
  career: { id: 'career-inf', name: 'Ingeniería Informática', code: 'INF' },
  faculty: { id: 'faculty-fi', name: 'Facultad de Ingeniería', shortName: 'FI' },
  university: { id: 'university-unju', name: 'Universidad Nacional de Jujuy', shortName: 'UNJU' },
};

function entry(n: number, overrides: Partial<EventEntry> = {}): EventEntry {
  return {
    eventId: `event-${n}`,
    dateId: `date-${n}`,
    startsAt: '2026-12-05T20:30:00.000Z',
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

type Page = { items: EventEntry[]; nextCursor: string | null };

/**
 * Answers the API: each listing request by its exact path, the Destacado, and
 * the signed-in student's carreras. Any other listing path is an error.
 */
function serve({
  careers = [],
  featured = null,
  pages = {},
}: {
  careers?: DeclaredCareer[];
  featured?: EventEntry | null;
  pages?: Record<string, Page | Error>;
}) {
  vi.mocked(api.get).mockImplementation(async (path: string) => {
    if (path === '/events/featured') return { data: { featured } };
    if (path === '/users/me/study-plans') return { data: careers };
    const page = pages[path];
    if (page instanceof Error) throw page;
    if (page) return { data: page };
    throw new Error(`Unexpected request: ${path}`);
  });
}

const page = (items: EventEntry[], nextCursor: string | null = null): Page => ({
  items,
  nextCursor,
});

/** The paths of every `GET /events` listing request, in order. */
const listingRequests = () =>
  vi
    .mocked(api.get)
    .mock.calls.map(([path]) => path)
    .filter((path) => path === '/events' || path.startsWith('/events?'));

/** The arguments of every `GET /events/featured` request, in order. */
const featuredRequests = () =>
  vi.mocked(api.get).mock.calls.filter(([path]) => path === '/events/featured');

function openAt(search: string) {
  nav.go(`/eventos${search}`);
}

function rememberDeviceFaculty(universityShortName = 'UNJU') {
  localStorage.setItem(
    UBICACION_STORAGE_KEY,
    JSON.stringify({
      universityId: 'university-1',
      universityShortName,
      facultyId: 'faculty-fi',
      facultyShortName: 'FI',
    }),
  );
}

const chip = (name: string | RegExp) =>
  within(screen.getByRole('group', { name: 'Filtros' })).getByRole('button', { name });
const queryChip = (name: string) =>
  within(screen.getByRole('group', { name: 'Filtros' })).queryByRole('button', { name });
const listedTitles = () =>
  within(screen.getByRole('list', { name: 'Eventos' }))
    .getAllByRole('heading', { level: 3 })
    .map((heading) => heading.textContent);

beforeEach(() => {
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
  useAuthStore.setState({ isLoading: true, user: null });
});

describe('EventsListing (/eventos)', () => {
  it('groups real entries by their Jujuy month without losing selected fechas', async () => {
    serve({
      pages: {
        '/events': page([
          entry(1, { startsAt: '2027-01-01T01:00:00.000Z' }),
          entry(2, { startsAt: '2027-01-03T20:30:00.000Z' }),
        ]),
      },
    });
    render(<EventsListing />);
    expect(await screen.findByRole('heading', { name: 'Diciembre 2026' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Enero 2027' })).toBeInTheDocument();
    expect(listedTitles()).toEqual(['Evento 1', 'Evento 2']);
    expect(screen.getByRole('link', { name: 'Me interesa: Evento 1' })).toHaveAttribute(
      'href',
      '/eventos/event-1?date=date-1#event-actions',
    );
  });

  it('lists every entry with its card for a signed-out visitor, without a facultad', async () => {
    serve({ pages: { '/events': page([entry(1), entry(2)]) } });

    render(<EventsListing />);

    expect(await screen.findByRole('heading', { name: 'Evento 1' })).toBeInTheDocument();
    expect(listedTitles()).toEqual(['Evento 1', 'Evento 2']);
    expect(screen.getByRole('link', { name: 'Evento 2' })).toHaveAttribute(
      'href',
      '/eventos/event-2?date=date-2',
    );
    expect(listingRequests()).toEqual(['/events']);
    expect(screen.getByRole('link', { name: /Calendario/ })).toHaveAttribute(
      'href',
      '/eventos/calendario',
    );
  });

  describe('Destacado', () => {
    it('shows the featured entry the API returns above the list (Most marked evento)', async () => {
      serve({
        featured: entry(30, { title: 'Jornada de Programación Competitiva', interestCount: 30 }),
        pages: { '/events': page([entry(1)]) },
      });

      render(<EventsListing />);

      const featured = await screen.findByRole('region', { name: 'Destacado' });
      expect(
        within(featured).getByRole('heading', { name: 'Jornada de Programación Competitiva' }),
      ).toBeInTheDocument();
      expect(
        within(featured).getByRole('link', { name: 'Jornada de Programación Competitiva' }),
      ).toHaveAttribute('href', '/eventos/event-30?date=date-30');
      expect(within(featured).getByText('30 interesados')).toBeInTheDocument();
      expect(featuredRequests()).toEqual([['/events/featured', { params: {} }]]);
      // Above the list.
      const list = await screen.findByRole('list', { name: 'Eventos' });
      expect(
        featured.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it('is not shown when the API returns none', async () => {
      serve({ pages: { '/events': page([entry(1)]) } });

      render(<EventsListing />);

      await screen.findByRole('heading', { name: 'Evento 1' });
      expect(featuredRequests()).toHaveLength(1);
      expect(screen.queryByRole('region', { name: 'Destacado' })).not.toBeInTheDocument();
    });

    it('is not filtered by the chips', async () => {
      openAt('?when=week&free=true');
      serve({ featured: entry(9), pages: { '/events?when=week&free=true': page([entry(1)]) } });

      render(<EventsListing />);

      await screen.findByRole('region', { name: 'Destacado' });
      expect(featuredRequests()).toEqual([['/events/featured', { params: {} }]]);
    });

    it('does not show unrelated featured events in the followed-organizers view', async () => {
      useAuthStore.setState({ isLoading: false, user: student });
      openAt('?followed=true');
      serve({ featured: entry(9), pages: { '/events?followed=true': page([entry(1)]) } });
      render(<EventsListing />);
      expect(await screen.findByRole('heading', { name: 'Evento 1' })).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Destacado' })).not.toBeInTheDocument();
      expect(featuredRequests()).toHaveLength(0);
    });
  });

  describe('filters kept in the URL', () => {
    it('writes Fin de semana to the URL and asks for it (Weekend filter)', async () => {
      serve({
        pages: {
          '/events': page([entry(1)]),
          '/events?when=weekend': page([entry(6, { title: 'Sábado de ajedrez' })]),
        },
      });
      const user = userEvent.setup();
      render(<EventsListing />);
      await screen.findByRole('heading', { name: 'Evento 1' });

      await user.click(chip('Fin de semana'));

      expect(nav.replace.mock.calls).toEqual([['/eventos?when=weekend', { scroll: false }]]);
      expect(await screen.findByRole('heading', { name: 'Sábado de ajedrez' })).toBeInTheDocument();
      expect(listingRequests()).toEqual(['/events', '/events?when=weekend']);
      expect(chip('Fin de semana')).toHaveAttribute('aria-pressed', 'true');
    });

    it('shows the filters of an opened URL applied and forwards them as they are', async () => {
      openAt('?when=week&category=TALK&category=WORKSHOP&time=night&free=true');
      serve({
        pages: {
          '/events?when=week&category=TALK&category=WORKSHOP&time=night&free=true': page([
            entry(1),
          ]),
        },
      });
      const user = userEvent.setup();

      render(<EventsListing />);

      await screen.findByRole('heading', { name: 'Evento 1' });
      expect(listingRequests()).toEqual([
        '/events?when=week&category=TALK&category=WORKSHOP&time=night&free=true',
      ]);
      expect(chip('Esta semana')).toHaveAttribute('aria-pressed', 'true');
      expect(chip('Fin de semana')).toHaveAttribute('aria-pressed', 'false');
      expect(chip('Gratis')).toHaveAttribute('aria-pressed', 'true');
      expect(chip(/^Tipo/)).toHaveTextContent('Tipo · 2');
      expect(chip(/^Horario/)).toHaveTextContent('Horario · Noche');

      await user.click(chip(/^Tipo/));
      const tipos = screen.getByRole('group', { name: 'Tipo' });
      expect(within(tipos).getByRole('button', { name: 'Charla' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(within(tipos).getByRole('button', { name: 'Taller' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(within(tipos).getByRole('button', { name: 'Competencia' })).toHaveAttribute(
        'aria-pressed',
        'false',
      );
    });

    it('keeps Esta semana and Fin de semana mutually exclusive, and the other filters', async () => {
      openAt('?when=week&free=true');
      serve({
        pages: {
          '/events?when=week&free=true': page([entry(1)]),
          '/events?when=weekend&free=true': page([entry(2)]),
          '/events?free=true': page([entry(3)]),
        },
      });
      const user = userEvent.setup();
      render(<EventsListing />);
      await screen.findByRole('heading', { name: 'Evento 1' });

      await user.click(chip('Fin de semana'));
      await screen.findByRole('heading', { name: 'Evento 2' });
      await user.click(chip('Fin de semana'));
      await screen.findByRole('heading', { name: 'Evento 3' });

      expect(nav.replace.mock.calls).toEqual([
        ['/eventos?when=weekend&free=true', { scroll: false }],
        ['/eventos?free=true', { scroll: false }],
      ]);
      expect(chip('Esta semana')).toHaveAttribute('aria-pressed', 'false');
      expect(chip('Fin de semana')).toHaveAttribute('aria-pressed', 'false');
    });

    it('selects several tipos and one horario', async () => {
      serve({
        pages: {
          '/events': page([entry(1)]),
          '/events?category=TALK': page([entry(2)]),
          '/events?category=TALK&category=WORKSHOP': page([entry(3)]),
          '/events?category=TALK&category=WORKSHOP&time=morning': page([entry(4)]),
        },
      });
      const user = userEvent.setup();
      render(<EventsListing />);
      await screen.findByRole('heading', { name: 'Evento 1' });

      await user.click(chip(/^Tipo/));
      await user.click(
        within(screen.getByRole('group', { name: 'Tipo' })).getByRole('button', {
          name: 'Charla',
        }),
      );
      await user.click(
        within(screen.getByRole('group', { name: 'Tipo' })).getByRole('button', {
          name: 'Taller',
        }),
      );
      await user.click(chip(/^Horario/));
      await user.click(
        within(screen.getByRole('group', { name: 'Horario' })).getByRole('button', {
          name: 'Mañana',
        }),
      );

      expect(await screen.findByRole('heading', { name: 'Evento 4' })).toBeInTheDocument();
      expect(nav.replace.mock.calls).toEqual([
        ['/eventos?category=TALK', { scroll: false }],
        ['/eventos?category=TALK&category=WORKSHOP', { scroll: false }],
        ['/eventos?category=TALK&category=WORKSHOP&time=morning', { scroll: false }],
      ]);
    });

    it('drops values the API would refuse', async () => {
      openAt('?when=someday&category=PARTY&category=TALK&time=late&free=1');
      serve({ pages: { '/events?category=TALK': page([entry(1)]) } });

      render(<EventsListing />);

      await screen.findByRole('heading', { name: 'Evento 1' });
      expect(listingRequests()).toEqual(['/events?category=TALK']);
    });
  });

  describe('Mi facultad', () => {
    it('is hidden without a facultad, and an opened `mine` is not sent', async () => {
      openAt('?mine=true');
      serve({ pages: { '/events': page([entry(1)]) } });

      render(<EventsListing />);

      await screen.findByRole('heading', { name: 'Evento 1' });
      expect(queryChip('Mi facultad')).not.toBeInTheDocument();
      expect(listingRequests()).toEqual(['/events']);
    });

    it('is hidden for a signed-in student without carreras', async () => {
      useAuthStore.setState({ isLoading: false, user: student });
      serve({ careers: [], pages: { '/events': page([entry(1)]) } });

      render(<EventsListing />);

      await screen.findByRole('heading', { name: 'Evento 1' });
      expect(queryChip('Mi facultad')).not.toBeInTheDocument();
    });

    it('is shown for a signed-in student with carreras, who sends no device facultad', async () => {
      rememberDeviceFaculty();
      useAuthStore.setState({ isLoading: false, user: student });
      serve({
        careers: [fiCareer],
        pages: { '/events': page([entry(1)]), '/events?mine=true': page([entry(2)]) },
      });
      const user = userEvent.setup();
      render(<EventsListing />);
      await screen.findByRole('heading', { name: 'Evento 1' });

      await user.click(chip('Mi facultad'));

      expect(await screen.findByRole('heading', { name: 'Evento 2' })).toBeInTheDocument();
      expect(nav.replace.mock.calls).toEqual([['/eventos?mine=true', { scroll: false }]]);
      expect(listingRequests()).toEqual(['/events', '/events?mine=true']);
      expect(featuredRequests()).toEqual([['/events/featured', { params: {} }]]);
    });

    it('uses the «¿Qué estudiás?» facultad of a signed-out visitor', async () => {
      rememberDeviceFaculty();
      serve({
        pages: {
          '/events?faculty=faculty-fi': page([entry(1)]),
          '/events?mine=true&faculty=faculty-fi': page([entry(2)]),
        },
      });
      const user = userEvent.setup();
      render(<EventsListing />);
      await screen.findByRole('heading', { name: 'Evento 1' });

      await user.click(chip('Mi facultad'));

      expect(await screen.findByRole('heading', { name: 'Evento 2' })).toBeInTheDocument();
      expect(nav.replace.mock.calls).toEqual([['/eventos?mine=true', { scroll: false }]]);
      expect(listingRequests()).toEqual([
        '/events?faculty=faculty-fi',
        '/events?mine=true&faculty=faculty-fi',
      ]);
      expect(featuredRequests()).toEqual([
        ['/events/featured', { params: { faculty: 'faculty-fi' } }],
      ]);
    });

    it('uses the «¿Qué estudiás?» facultad of a signed-in student without carreras', async () => {
      rememberDeviceFaculty();
      useAuthStore.setState({ isLoading: false, user: student });
      serve({
        careers: [],
        pages: {
          '/events?faculty=faculty-fi': page([entry(1)]),
          '/events?mine=true&faculty=faculty-fi': page([entry(2)]),
        },
      });
      const user = userEvent.setup();
      render(<EventsListing />);
      await screen.findByRole('heading', { name: 'Evento 1' });

      await user.click(chip('Mi facultad'));

      expect(await screen.findByRole('heading', { name: 'Evento 2' })).toBeInTheDocument();
      expect(nav.replace.mock.calls).toEqual([['/eventos?mine=true', { scroll: false }]]);
      expect(listingRequests()).toEqual([
        '/events?faculty=faculty-fi',
        '/events?mine=true&faculty=faculty-fi',
      ]);
      expect(featuredRequests()).toEqual([
        ['/events/featured', { params: { faculty: 'faculty-fi' } }],
      ]);
    });

    it('uses a device facultad of any universidad', async () => {
      rememberDeviceFaculty('UBA');
      serve({ pages: { '/events?faculty=faculty-fi': page([entry(1)]) } });

      render(<EventsListing />);

      await screen.findByRole('heading', { name: 'Evento 1' });
      expect(chip('Mi facultad')).toBeInTheDocument();
      expect(listingRequests()).toEqual(['/events?faculty=faculty-fi']);
    });
  });

  describe('Guardados and «Me interesan»', () => {
    it('requires sign-in for the followed-organizers URL without requesting public results', async () => {
      openAt('?followed=true');
      serve({});
      render(<EventsListing />);
      const prompt = await screen.findByRole('region', {
        name: 'Iniciá sesión para ver los organizadores que seguís',
      });
      expect(within(prompt).getByRole('link', { name: 'Iniciar sesión' })).toHaveAttribute(
        'href',
        '/auth/login?redirect=%2Feventos%3Ffollowed%3Dtrue',
      );
      expect(listingRequests()).toEqual([]);
    });
    it('sends a signed-out visitor to sign in and back with Guardados applied (Guardados while signed out)', async () => {
      openAt('?when=week');
      serve({ pages: { '/events?when=week': page([entry(1)]) } });
      const user = userEvent.setup();
      render(<EventsListing />);
      await screen.findByRole('heading', { name: 'Evento 1' });

      await user.click(chip('Guardados'));

      expect(nav.push.mock.calls).toEqual([
        ['/auth/login?redirect=%2Feventos%3Fwhen%3Dweek%26saved%3Dtrue'],
      ]);
      expect(nav.replace).not.toHaveBeenCalled();
      expect(listingRequests()).toEqual(['/events?when=week']);
    });

    it('sends a signed-out visitor to sign in and back on the «Me interesan» tab', async () => {
      serve({ pages: { '/events': page([entry(1)]) } });
      const user = userEvent.setup();
      render(<EventsListing />);
      await screen.findByRole('heading', { name: 'Evento 1' });

      await user.click(screen.getByRole('button', { name: 'Me interesan' }));

      expect(nav.push.mock.calls).toEqual([
        ['/auth/login?redirect=%2Feventos%3Finterested%3Dtrue'],
      ]);
      expect(listingRequests()).toEqual(['/events']);
    });

    it('asks a signed-out visitor who opens Guardados to sign in, without a request', async () => {
      openAt('?saved=true');
      serve({ featured: entry(9) });

      render(<EventsListing />);

      const prompt = await screen.findByRole('region', {
        name: 'Iniciá sesión para ver tus guardados',
      });
      expect(within(prompt).getByRole('link', { name: 'Iniciar sesión' })).toHaveAttribute(
        'href',
        '/auth/login?redirect=%2Feventos%3Fsaved%3Dtrue',
      );
      await screen.findByRole('region', { name: 'Destacado' });
      expect(listingRequests()).toEqual([]);
    });

    it('asks a signed-out visitor who opens «Me interesan» to sign in, without a request', async () => {
      openAt('?interested=true');
      serve({});

      render(<EventsListing />);

      const prompt = await screen.findByRole('region', {
        name: 'Iniciá sesión para ver los eventos que te interesan',
      });
      expect(within(prompt).getByRole('link', { name: 'Iniciar sesión' })).toHaveAttribute(
        'href',
        '/auth/login?redirect=%2Feventos%3Finterested%3Dtrue',
      );
      await waitFor(() => expect(featuredRequests()).toHaveLength(1));
      expect(listingRequests()).toEqual([]);
    });

    it('filters a signed-in student’s Guardados and «Me interesan» in the URL', async () => {
      useAuthStore.setState({ isLoading: false, user: student });
      serve({
        pages: {
          '/events': page([entry(1)]),
          '/events?saved=true': page([entry(2)]),
          '/events?saved=true&interested=true': page([entry(3)]),
        },
      });
      const user = userEvent.setup();
      render(<EventsListing />);
      await screen.findByRole('heading', { name: 'Evento 1' });

      await user.click(chip('Guardados'));
      await screen.findByRole('heading', { name: 'Evento 2' });
      await user.click(screen.getByRole('button', { name: 'Me interesan' }));
      await screen.findByRole('heading', { name: 'Evento 3' });

      expect(nav.push).not.toHaveBeenCalled();
      expect(nav.replace.mock.calls).toEqual([
        ['/eventos?saved=true', { scroll: false }],
        ['/eventos?saved=true&interested=true', { scroll: false }],
      ]);
      expect(screen.getByRole('button', { name: 'Me interesan' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(screen.getByRole('button', { name: 'Todos' })).toHaveAttribute(
        'aria-pressed',
        'false',
      );
    });
  });

  describe('empty state', () => {
    it('offers to clear every filter and the tab when the filters leave nothing', async () => {
      useAuthStore.setState({ isLoading: false, user: student });
      openAt('?when=week&free=true&interested=true');
      serve({
        pages: {
          '/events?when=week&free=true&interested=true': page([]),
          '/events': page([entry(1)]),
        },
      });
      const user = userEvent.setup();
      render(<EventsListing />);

      expect(
        await screen.findByRole('heading', { name: 'No hay eventos con estos filtros' }),
      ).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }));

      expect(nav.replace.mock.calls).toEqual([['/eventos', { scroll: false }]]);
      expect(await screen.findByRole('heading', { name: 'Evento 1' })).toBeInTheDocument();
      expect(chip('Esta semana')).toHaveAttribute('aria-pressed', 'false');
      expect(screen.getByRole('button', { name: 'Todos' })).toHaveAttribute('aria-pressed', 'true');
    });

    it('links to Crear evento when there are no eventos at all', async () => {
      serve({ pages: { '/events': page([]) } });

      render(<EventsListing />);

      const empty = (
        await screen.findByRole('heading', { name: 'Todavía no hay eventos' })
      ).closest('section');
      expect(empty).not.toBeNull();
      expect(within(empty!).getByRole('link', { name: 'Crear evento' })).toHaveAttribute(
        'href',
        '/eventos/nuevo',
      );
      expect(screen.queryByRole('button', { name: 'Limpiar filtros' })).not.toBeInTheDocument();
    });
  });

  describe('load more', () => {
    it('appends the next page in order until there are no more', async () => {
      openAt('?when=week');
      serve({
        pages: {
          '/events?when=week': page([entry(1), entry(2)], 'cursor-1'),
          '/events?when=week&cursor=cursor-1': page([entry(3)], 'cursor-2'),
          '/events?when=week&cursor=cursor-2': page([entry(4)]),
        },
      });
      const user = userEvent.setup();
      render(<EventsListing />);
      await screen.findByRole('heading', { name: 'Evento 2' });

      await user.click(screen.getByRole('button', { name: 'Cargar más' }));
      await screen.findByRole('heading', { name: 'Evento 3' });
      await user.click(screen.getByRole('button', { name: 'Cargar más' }));
      await screen.findByRole('heading', { name: 'Evento 4' });

      expect(listedTitles()).toEqual(['Evento 1', 'Evento 2', 'Evento 3', 'Evento 4']);
      expect(screen.queryByRole('button', { name: 'Cargar más' })).not.toBeInTheDocument();
      expect(listingRequests()).toEqual([
        '/events?when=week',
        '/events?when=week&cursor=cursor-1',
        '/events?when=week&cursor=cursor-2',
      ]);
    });

    it('sends the device facultad with the cursor', async () => {
      rememberDeviceFaculty();
      serve({
        pages: {
          '/events?faculty=faculty-fi': page([entry(1)], 'cursor-1'),
          '/events?faculty=faculty-fi&cursor=cursor-1': page([entry(2)]),
        },
      });
      const user = userEvent.setup();
      render(<EventsListing />);
      await screen.findByRole('heading', { name: 'Evento 1' });

      await user.click(screen.getByRole('button', { name: 'Cargar más' }));

      await screen.findByRole('heading', { name: 'Evento 2' });
      expect(listingRequests()).toEqual([
        '/events?faculty=faculty-fi',
        '/events?faculty=faculty-fi&cursor=cursor-1',
      ]);
    });

    it('starts again from the first page when a filter changes', async () => {
      serve({
        pages: {
          '/events': page([entry(1)], 'cursor-1'),
          '/events?cursor=cursor-1': page([entry(2)], 'cursor-2'),
          '/events?free=true': page([entry(5)]),
        },
      });
      const user = userEvent.setup();
      render(<EventsListing />);
      await screen.findByRole('heading', { name: 'Evento 1' });
      await user.click(screen.getByRole('button', { name: 'Cargar más' }));
      await screen.findByRole('heading', { name: 'Evento 2' });

      await user.click(chip('Gratis'));

      await screen.findByRole('heading', { name: 'Evento 5' });
      expect(listedTitles()).toEqual(['Evento 5']);
      expect(listingRequests()).toEqual([
        '/events',
        '/events?cursor=cursor-1',
        '/events?free=true',
      ]);
      expect(screen.queryByRole('button', { name: 'Cargar más' })).not.toBeInTheDocument();
    });

    it('keeps the loaded entries and offers a retry when the next page fails', async () => {
      serve({
        pages: {
          '/events': page([entry(1)], 'cursor-1'),
          '/events?cursor=cursor-1': new Error('network'),
        },
      });
      const user = userEvent.setup();
      render(<EventsListing />);
      await screen.findByRole('heading', { name: 'Evento 1' });

      await user.click(screen.getByRole('button', { name: 'Cargar más' }));

      expect(await screen.findByText('No pudimos cargar más eventos.')).toBeInTheDocument();
      expect(listedTitles()).toEqual(['Evento 1']);
      expect(screen.getByRole('button', { name: 'Cargar más' })).toBeEnabled();
    });
  });

  it('shows an error with a retry when the listing fails', async () => {
    serve({ pages: { '/events': new Error('network') } });
    const user = userEvent.setup();
    render(<EventsListing />);

    expect(
      await screen.findByRole('heading', { name: 'No pudimos cargar los eventos' }),
    ).toBeInTheDocument();
    serve({ pages: { '/events': page([entry(1)]) } });
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('heading', { name: 'Evento 1' })).toBeInTheDocument();
    expect(listingRequests()).toEqual(['/events', '/events']);
  });
});
