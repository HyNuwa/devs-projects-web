import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '@/lib/api';
import type { DeclaredCareer } from '@/lib/study-plans-client';
import { useAuthStore } from '@/stores/authStore';
import { resetUbicacionStore, UBICACION_STORAGE_KEY } from '@/stores/ubicacionStore';
import type { User } from '@/types/auth';
import type { EventEntry } from '@/types/events';

import { UpcomingEventsBlock } from './UpcomingEventsBlock';

vi.mock('@/lib/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }));

const fi = { id: 'faculty-fi', name: 'Facultad de Ingeniería', shortName: 'FI' };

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
  faculty: fi,
  university: { id: 'university-unju', name: 'Universidad Nacional de Jujuy', shortName: 'UNJU' },
};

function entry(n: number): EventEntry {
  return {
    eventId: `event-${n}`,
    dateId: `date-${n}`,
    startsAt: '2026-12-05T20:30:00.000Z',
    endsAt: null,
    title: `Evento ${n}`,
    category: 'TALK',
    faculty: fi,
    cover: null,
    modality: 'IN_PERSON',
    place: 'Aula 15',
    interestCount: 0,
    isFree: false,
    nearby: false,
  };
}

type Answer = { faculty: typeof fi | null; entries: EventEntry[] } | Error;

/** Answers each Portada request by its exact path, and the signed-in student's carreras. */
function serve(answers: Record<string, Answer>, careers: DeclaredCareer[] = []) {
  vi.mocked(api.get).mockImplementation(async (path: string) => {
    if (path === '/users/me/study-plans') return { data: careers };
    const answer = answers[path];
    if (answer instanceof Error) throw answer;
    if (answer) return { data: answer };
    throw new Error(`Unexpected request: ${path}`);
  });
}

/** The paths of every `GET /discovery/upcoming-events` request, in order. */
const portadaRequests = () =>
  vi
    .mocked(api.get)
    .mock.calls.map(([path]) => path)
    .filter((path) => path.startsWith('/discovery/upcoming-events'));

function rememberDeviceFaculty() {
  localStorage.setItem(
    UBICACION_STORAGE_KEY,
    JSON.stringify({
      universityId: 'university-unju',
      universityShortName: 'UNJU',
      facultyId: 'faculty-fi',
      facultyShortName: 'FI',
    }),
  );
}

const badRequest = () => Object.assign(new Error('Bad Request'), { response: { status: 400 } });

type Feed = { faculty: typeof fi | null; entries: EventEntry[] };

const fiFeed: Feed = { faculty: fi, entries: [entry(1), entry(2), entry(3)] };
const universityFeed: Feed = { faculty: null, entries: [entry(7), entry(8)] };

/**
 * Answers the Portada request for whoever is signed in when it is made: the FI
 * feed for the student, `signedOutFeed` for a visitor without a device facultad,
 * and the FI feed when a visitor sends `faculty=faculty-fi`. The student's carreras are
 * `careers`, or that request fails.
 */
function serveByViewer(
  signedOutFeed: Feed | Promise<Feed> = universityFeed,
  careers: DeclaredCareer[] | Error = [fiCareer],
) {
  vi.mocked(api.get).mockImplementation(async (path: string) => {
    if (path === '/auth/me') return { data: student };
    if (path === '/users/me/study-plans') {
      if (careers instanceof Error) throw careers;
      return { data: careers };
    }
    if (path === '/discovery/upcoming-events') {
      return { data: useAuthStore.getState().user ? fiFeed : await signedOutFeed };
    }
    if (path === '/discovery/upcoming-events?faculty=faculty-fi' && !useAuthStore.getState().user) {
      return { data: fiFeed };
    }
    throw new Error(`Unexpected request: ${path}`);
  });
}

async function signIn() {
  vi.mocked(api.post).mockResolvedValue({ data: { user: student } });
  await act(async () => {
    await useAuthStore.getState().login({ email: student.email, password: 'secret' });
  });
}

async function signOut() {
  await act(async () => {
    await useAuthStore.getState().logout();
  });
}

const block = () => screen.getByRole('region', { name: /Próximamente en la|Próximos eventos/ });
const cardTitles = () =>
  within(block())
    .getAllByRole('heading', { level: 3 })
    .map((heading) => heading.textContent);

beforeEach(() => {
  vi.mocked(api.get).mockReset();
  vi.mocked(api.post).mockReset();
  localStorage.clear();
  resetUbicacionStore();
  useAuthStore.setState({ isLoading: false, user: null });
});

afterEach(() => {
  cleanup();
  useAuthStore.setState({ isLoading: true, user: null });
});

describe('UpcomingEventsBlock (Portada «Próximamente»)', () => {
  // openspec events/discovery «Portada block», scenario «FI student opens the Portada»:
  // FI has 5 upcoming eventos and the API answers the next 3.
  it('shows the next 3 eventos of an FI student, named after the facultad, with «Ver calendario»', async () => {
    useAuthStore.setState({ isLoading: false, user: student });
    serve(
      { '/discovery/upcoming-events': { faculty: fi, entries: [entry(1), entry(2), entry(3)] } },
      [fiCareer],
    );

    render(<UpcomingEventsBlock />);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Próximamente en la FI' }),
    ).toBeInTheDocument();
    expect(cardTitles()).toEqual(['Evento 1', 'Evento 2', 'Evento 3']);
    expect(within(block()).getByRole('link', { name: 'Evento 2' })).toHaveAttribute(
      'href',
      '/eventos/event-2?date=date-2',
    );
    expect(within(block()).getByRole('link', { name: /Ver calendario/ })).toHaveAttribute(
      'href',
      '/eventos/calendario',
    );
    expect(portadaRequests()).toEqual(['/discovery/upcoming-events']);
  });

  it('sends the device facultad of a signed-out visitor, as the listing does', async () => {
    rememberDeviceFaculty();
    serve({
      '/discovery/upcoming-events?faculty=faculty-fi': { faculty: fi, entries: [entry(1)] },
    });

    render(<UpcomingEventsBlock />);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Próximamente en la FI' }),
    ).toBeInTheDocument();
    expect(cardTitles()).toEqual(['Evento 1']);
    expect(portadaRequests()).toEqual(['/discovery/upcoming-events?faculty=faculty-fi']);
  });

  it('reads again without the device facultad when the API refuses it', async () => {
    rememberDeviceFaculty();
    serve({
      '/discovery/upcoming-events?faculty=faculty-fi': badRequest(),
      '/discovery/upcoming-events': { faculty: null, entries: [entry(1)] },
    });

    render(<UpcomingEventsBlock />);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Próximos eventos' }),
    ).toBeInTheDocument();
    expect(portadaRequests()).toEqual([
      '/discovery/upcoming-events?faculty=faculty-fi',
      '/discovery/upcoming-events',
    ]);
  });

  it('names the universidad when no facultad is known', async () => {
    serve({ '/discovery/upcoming-events': { faculty: null, entries: [entry(1), entry(2)] } });

    render(<UpcomingEventsBlock />);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Próximos eventos' }),
    ).toBeInTheDocument();
    expect(cardTitles()).toEqual(['Evento 1', 'Evento 2']);
    expect(portadaRequests()).toEqual(['/discovery/upcoming-events']);
  });

  it.each<[string, Answer]>([
    ['there are no upcoming eventos', { faculty: fi, entries: [] }],
    ['the API fails', new Error('unavailable')],
  ])('is not rendered at all when %s', async (_case, answer) => {
    serve({ '/discovery/upcoming-events': answer });

    const { container } = render(<UpcomingEventsBlock />);

    await waitFor(() => expect(portadaRequests()).toEqual(['/discovery/upcoming-events']));
    await act(async () => {});
    expect(container).toBeEmptyDOMElement();
  });

  // The concept's «Esta semana» card counts the eventos of the listing's week filter.
  it("counts this week's eventos once each in the «Esta semana» card", async () => {
    serve({
      '/discovery/upcoming-events': { faculty: null, entries: [entry(1), entry(2)] },
      '/events?when=week': {
        items: [entry(1), { ...entry(1), dateId: 'date-1b' }, entry(2), entry(5)],
        nextCursor: null,
      } as unknown as Answer,
    });

    render(<UpcomingEventsBlock />);

    const week = await screen.findByRole('link', { name: /Esta semana/ });
    expect(week).toHaveTextContent('3 eventos');
    expect(week).toHaveAttribute('href', '/eventos?when=week');
    expect(cardTitles()).toEqual(['Evento 1', 'Evento 2']);
  });

  it('marks a partial count with + and leaves the card out when the week is empty', async () => {
    serve({
      '/discovery/upcoming-events': { faculty: null, entries: [entry(1)] },
      '/events?when=week': { items: [entry(1)], nextCursor: 'next' } as unknown as Answer,
    });

    render(<UpcomingEventsBlock />);
    expect(await screen.findByRole('link', { name: /Esta semana/ })).toHaveTextContent(
      '1+ eventos',
    );
    cleanup();

    serve({
      '/discovery/upcoming-events': { faculty: null, entries: [entry(1)] },
      '/events?when=week': { items: [], nextCursor: null } as unknown as Answer,
    });
    render(<UpcomingEventsBlock />);
    await screen.findByRole('heading', { level: 2, name: 'Próximos eventos' });
    await act(async () => {});
    expect(screen.queryByRole('link', { name: /Esta semana/ })).not.toBeInTheDocument();
  });

  describe('when the viewer signs in or out with the Portada open', () => {
    it('reads the FI eventos again when a visitor without a device facultad signs in', async () => {
      serveByViewer();

      render(<UpcomingEventsBlock />);

      expect(
        await screen.findByRole('heading', { level: 2, name: 'Próximos eventos' }),
      ).toBeInTheDocument();
      expect(cardTitles()).toEqual(['Evento 7', 'Evento 8']);

      await signIn();

      expect(
        await screen.findByRole('heading', { level: 2, name: 'Próximamente en la FI' }),
      ).toBeInTheDocument();
      expect(cardTitles()).toEqual(['Evento 1', 'Evento 2', 'Evento 3']);
      expect(portadaRequests()).toEqual([
        '/discovery/upcoming-events',
        '/discovery/upcoming-events',
      ]);
    });

    it('reads the universidad eventos again when the FI student signs out', async () => {
      useAuthStore.setState({ isLoading: false, user: student });
      serveByViewer();

      render(<UpcomingEventsBlock />);

      expect(
        await screen.findByRole('heading', { level: 2, name: 'Próximamente en la FI' }),
      ).toBeInTheDocument();
      expect(cardTitles()).toEqual(['Evento 1', 'Evento 2', 'Evento 3']);
      expect(portadaRequests()).toEqual(['/discovery/upcoming-events']);

      await signOut();

      expect(
        await screen.findByRole('heading', { level: 2, name: 'Próximos eventos' }),
      ).toBeInTheDocument();
      expect(cardTitles()).toEqual(['Evento 7', 'Evento 8']);
      const afterSignOut = portadaRequests().slice(1);
      expect(afterSignOut.at(-1)).toBe('/discovery/upcoming-events');
      expect(
        afterSignOut.every((path) =>
          ['/discovery/upcoming-events', '/discovery/upcoming-events?faculty=faculty-fi'].includes(
            path,
          ),
        ),
      ).toBe(true);
    });

    it('reads the universidad eventos again when the FI student signs out without loaded carreras', async () => {
      useAuthStore.setState({ isLoading: false, user: student });
      serveByViewer(universityFeed, new Error('unavailable'));

      render(<UpcomingEventsBlock />);

      expect(
        await screen.findByRole('heading', { level: 2, name: 'Próximamente en la FI' }),
      ).toBeInTheDocument();
      expect(cardTitles()).toEqual(['Evento 1', 'Evento 2', 'Evento 3']);

      await signOut();

      expect(
        await screen.findByRole('heading', { level: 2, name: 'Próximos eventos' }),
      ).toBeInTheDocument();
      expect(cardTitles()).toEqual(['Evento 7', 'Evento 8']);
      expect(portadaRequests()).toEqual([
        '/discovery/upcoming-events',
        '/discovery/upcoming-events',
      ]);
    });

    it('ignores the visitor answer that arrives after the student signed in', async () => {
      let answerVisitor: (feed: Feed) => void = () => {};
      serveByViewer(
        new Promise<Feed>((resolve) => {
          answerVisitor = resolve;
        }),
      );

      render(<UpcomingEventsBlock />);
      await waitFor(() => expect(portadaRequests()).toEqual(['/discovery/upcoming-events']));

      await signIn();
      expect(
        await screen.findByRole('heading', { level: 2, name: 'Próximamente en la FI' }),
      ).toBeInTheDocument();

      await act(async () => answerVisitor(universityFeed));

      expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Próximamente en la FI');
      expect(cardTitles()).toEqual(['Evento 1', 'Evento 2', 'Evento 3']);
      expect(portadaRequests()).toEqual([
        '/discovery/upcoming-events',
        '/discovery/upcoming-events',
      ]);
    });
  });
});
