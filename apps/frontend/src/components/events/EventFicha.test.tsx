import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/ui';
import { api } from '@/lib/api';
import { priorReviewReasonText } from '@/lib/publication-outcome';
import { useAuthStore } from '@/stores/authStore';
import type { User } from '@/types/auth';
import type { EventFecha, EventFicha as Ficha } from '@/types/events';

import { EventFicha } from './EventFicha';

vi.mock('@/lib/api', () => ({
  api: { delete: vi.fn(), get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));

const student: User = {
  id: 'user-ana',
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

const fecha = (id: string, startsAt: string, endsAt: string | null = null): EventFecha => ({
  id,
  startsAt,
  endsAt,
});

/** Saturdays, 17:30 on the Jujuy clock (UTC-3). */
const oct17 = fecha('date-1', '2026-10-17T20:30:00.000Z', '2026-10-17T23:30:00.000Z');
const nov14 = fecha('date-2', '2026-11-14T20:30:00.000Z', '2026-11-14T23:30:00.000Z');
const dec12 = fecha('date-3', '2026-12-12T20:30:00.000Z');

const notInterested = { isAuthor: false, interested: false, saved: false };

function ficha(overrides: Partial<Ficha> = {}): Ficha {
  return {
    id: 'event-1',
    title: 'Jornada de Programación Competitiva',
    category: 'COMPETITION',
    isFree: true,
    priceNote: null,
    faculty: {
      id: 'faculty-fi',
      name: 'Facultad de Ingeniería',
      shortName: 'FI',
      universityName: 'Universidad Nacional de Jujuy',
    },
    description: 'Tres horas para resolver problemas en equipos de tres.',
    organizer: { id: 'user-max', username: 'max', displayName: 'Max', avatarUrl: null },
    modality: 'IN_PERSON',
    place: 'Aula 15',
    onlineUrl: null,
    registrationUrl: 'https://forms.example.com/jornada',
    capacity: 40,
    interestCount: 4,
    images: [],
    selectedDate: nov14,
    otherDates: [dec12],
    isPast: false,
    lastDate: null,
    viewer: null,
    ...overrides,
  };
}

/** Answers `GET` for exactly `path`; any other read is an error. */
function serve(path: string, answer: Ficha | { response: { status: number } }) {
  vi.mocked(api.get).mockImplementation(async (requested: string) => {
    if (requested !== path) throw new Error(`Unexpected request: ${requested}`);
    if ('response' in answer) throw answer;
    return { data: answer };
  });
}

function signIn() {
  useAuthStore.setState({ isLoading: false, user: student });
}

/** Opens the ficha from the listing's `?date=`, or with none for `null`. */
async function open(data: Ficha, dateId: string | null = 'date-2') {
  serve(dateId ? `/events/event-1?date=${dateId}` : '/events/event-1', data);
  render(
    <ToastProvider>
      <EventFicha dateId={dateId ?? undefined} id="event-1" />
    </ToastProvider>,
  );
  await screen.findByRole('heading', { level: 1, name: data.title });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

it('places date and actions before the description and never invents a map', async () => {
  await open(ficha());
  const actions = screen.getByRole('region', { name: 'Acciones del evento' });
  const description = screen.getByText('Tres horas para resolver problemas en equipos de tres.');
  expect(
    actions.compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(within(actions).getByRole('link', { name: /Inscribirme/ })).toHaveAttribute(
    'href',
    'https://forms.example.com/jornada',
  );
  expect(screen.getByRole('region', { name: 'Dónde' })).toHaveTextContent('Aula 15');
  expect(screen.queryByRole('img', { name: /mapa/i })).not.toBeInTheDocument();
});

it('shows real location inside the action card and separates its date and time', async () => {
  await open(ficha());
  const actions = screen.getByRole('region', { name: 'Acciones del evento' });
  const location = within(actions).getByRole('region', { name: 'Ubicación del evento' });
  expect(location).toHaveTextContent('FI · Aula 15');
  expect(location).toHaveTextContent('Facultad de Ingeniería · Universidad Nacional de Jujuy');
  const date = within(actions).getByRole('region', { name: 'Esta fecha' });
  expect(within(date).getByText('Sábado 14 de noviembre')).toBeInTheDocument();
  expect(within(date).getByText('17:30 a 20:30')).toBeInTheDocument();
  expect(date).not.toHaveTextContent('·');
});

const fichaUrl = () => `${window.location.origin}/eventos/event-1?date=date-2`;

beforeEach(() => {
  vi.mocked(api.get).mockReset();
  vi.mocked(api.put).mockReset();
  vi.mocked(api.delete).mockReset();
  vi.mocked(api.post).mockReset();
  useAuthStore.setState({ isLoading: false, user: null });
});

afterEach(() => {
  cleanup();
  useAuthStore.setState({ isLoading: true, user: null });
  Reflect.deleteProperty(navigator, 'share');
});

describe('EventFicha (/eventos/[id])', () => {
  it('reads the ficha with the listing fecha and shows what the evento is', async () => {
    await open(ficha({ isFree: false, priceNote: 'Bono contribución $2000' }));

    expect(vi.mocked(api.get).mock.calls).toEqual([['/events/event-1?date=date-2']]);
    expect(screen.getByText('Competencia')).toBeInTheDocument();
    expect(screen.getByText('Bono contribución $2000')).toBeInTheDocument();
    expect(screen.queryByText('Gratis')).not.toBeInTheDocument();
    expect(screen.getByText('Facultad de Ingeniería')).toBeInTheDocument();
    expect(
      screen.getByText('Tres horas para resolver problemas en equipos de tres.'),
    ).toBeInTheDocument();
    expect(screen.getByText('4 interesados')).toBeInTheDocument();
  });

  it('reads the next upcoming fecha when the link names none', async () => {
    await open(ficha({ selectedDate: oct17, otherDates: [nov14, dec12] }), null);

    expect(vi.mocked(api.get).mock.calls).toEqual([['/events/event-1']]);
    expect(screen.getByText('Gratis')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Esta fecha' })).toHaveTextContent(
      'Sábado 17 de octubre 17:30 a 20:30',
    );
  });

  it('shows every flyer in order, the first as the cover', async () => {
    await open(
      ficha({
        images: [
          { position: 0, path: '/uploads/events/event-1/0.webp' },
          { position: 1, path: '/uploads/events/event-1/1.webp' },
          { position: 2, path: '/uploads/events/event-1/2.webp' },
        ],
      }),
    );

    const flyers = within(screen.getByRole('region', { name: 'Flyers' })).getAllByRole('img');
    expect(flyers.map((image) => [image.getAttribute('alt'), image.getAttribute('src')])).toEqual([
      [
        'Flyer de Jornada de Programación Competitiva',
        'http://localhost:3001/uploads/events/event-1/0.webp',
      ],
      [
        'Flyer 2 de Jornada de Programación Competitiva',
        'http://localhost:3001/uploads/events/event-1/1.webp',
      ],
      [
        'Flyer 3 de Jornada de Programación Competitiva',
        'http://localhost:3001/uploads/events/event-1/2.webp',
      ],
    ]);
    expect(screen.queryByRole('img', { name: /^Portada generada/ })).not.toBeInTheDocument();
  });

  it('shows the generated cover when there are no flyers', async () => {
    await open(ficha({ images: [] }));

    expect(
      screen.getByRole('img', { name: 'Portada generada: Jornada de Programación Competitiva' }),
    ).toBeInTheDocument();
  });

  it('Ficha opened from the second fecha: 14 Nov is «Esta fecha» and 12 Dec is under «Otras fechas»', async () => {
    await open(ficha({ selectedDate: nov14, otherDates: [dec12] }));

    expect(screen.getByRole('region', { name: 'Esta fecha' })).toHaveTextContent(
      'Sábado 14 de noviembre 17:30 a 20:30',
    );
    const others = screen.getByRole('region', { name: 'Otras fechas' });
    expect(
      within(others)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual(['/eventos/event-1?date=date-3']);
    expect(within(others).getByRole('link')).toHaveTextContent('Sábado 12 de diciembre · 17:30');
    expect(others).not.toHaveTextContent('14 de noviembre');
    expect(screen.queryByText('Ya pasó')).not.toBeInTheDocument();
  });

  it('has no «Otras fechas» for a single upcoming fecha', async () => {
    await open(ficha({ otherDates: [] }));

    expect(screen.queryByRole('region', { name: 'Otras fechas' })).not.toBeInTheDocument();
  });

  it('Past evento from a shared link: it loads, says «Ya pasó», and offers no «Inscribirme» or Me interesa', async () => {
    signIn();
    await open(
      ficha({
        selectedDate: null,
        otherDates: [],
        isPast: true,
        lastDate: oct17,
        viewer: notInterested,
      }),
    );

    const past = screen.getByRole('region', { name: 'Ya pasó' });
    expect(past).toHaveTextContent('Sábado 17 de octubre 17:30 a 20:30');
    expect(screen.queryByRole('region', { name: 'Esta fecha' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Inscribirme/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Me interesa' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('No registration link: no «Inscribirme»', async () => {
    await open(ficha({ registrationUrl: null }));

    expect(screen.queryByRole('link', { name: /Inscribirme/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/formulario del organizador/)).not.toBeInTheDocument();
  });

  it('«Inscribirme» opens the organizer’s form in a new tab and says so', async () => {
    await open(ficha());

    const register = screen.getByRole('link', { name: /Inscribirme/ });
    expect(register).toHaveAttribute('href', 'https://forms.example.com/jornada');
    expect(register).toHaveAttribute('target', '_blank');
    expect(register).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByText(/Te lleva al formulario del organizador/)).toHaveTextContent(
      'DevsProject no toma inscripciones',
    );
  });

  it('marks the cupo as informative, and shows none without one', async () => {
    await open(ficha({ capacity: 40 }));

    expect(screen.getByText(/Cupo: 40 lugares/)).toHaveTextContent(
      'Cupo: 40 lugares · informativo, lo indica el organizador',
    );

    cleanup();
    await open(ficha({ capacity: null }));
    expect(screen.queryByText(/Cupo/)).not.toBeInTheDocument();
  });

  it('«Map link»: «Abrir en el mapa» searches the place, the facultad and the universidad in Google Maps, in a new tab', async () => {
    await open(ficha({ place: 'Aula 15' }));

    const map = screen.getByRole('link', { name: /Abrir en el mapa/ });
    expect(map).toHaveAttribute(
      'href',
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        'Aula 15, Facultad de Ingeniería, Universidad Nacional de Jujuy',
      )}`,
    );
    expect(map).toHaveAttribute('target', '_blank');
    expect(map).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByText('Aula 15')).toBeInTheDocument();
  });

  it('a Virtual evento has no map, and its online link opens in a new tab', async () => {
    await open(
      ficha({ modality: 'VIRTUAL', place: null, onlineUrl: 'https://meet.example.com/jornada' }),
    );

    expect(screen.queryByRole('link', { name: /Abrir en el mapa/ })).not.toBeInTheDocument();
    expect(screen.getByText('Virtual')).toBeInTheDocument();
    const online = screen.getByRole('link', { name: /Abrir el link virtual/ });
    expect(online).toHaveAttribute('href', 'https://meet.example.com/jornada');
    expect(online).toHaveAttribute('target', '_blank');
    expect(online).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('«Quién organiza» links the author to their profile, «Publicado por la comunidad»', async () => {
    await open(ficha());

    const organizer = screen.getByRole('region', { name: 'Quién organiza' });
    expect(within(organizer).getByRole('link', { name: 'Max' })).toHaveAttribute(
      'href',
      '/usuarios/max',
    );
    expect(organizer).toHaveTextContent('Publicado por la comunidad');
  });

  it('Student marks an evento: the button shows it marked and the count goes from 4 to 5', async () => {
    signIn();
    const answer = deferred<{ data: { interested: boolean; interestCount: number } }>();
    vi.mocked(api.put).mockReturnValue(answer.promise);
    const user = userEvent.setup();
    await open(ficha({ interestCount: 4, viewer: notInterested }));

    const interest = screen.getByRole('button', { name: 'Me interesa' });
    expect(interest).toHaveAttribute('aria-pressed', 'false');
    await user.click(interest);

    expect(interest).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('5 interesados')).toBeInTheDocument();
    expect(vi.mocked(api.put).mock.calls).toEqual([['/events/event-1/interest']]);

    answer.resolve({ data: { interested: true, interestCount: 5 } });
    await waitFor(() => expect(interest).toBeEnabled());
    expect(interest).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('5 interesados')).toBeInTheDocument();
  });

  it('shows verified backing and follows without changing Me interesa', async () => {
    signIn();
    vi.mocked(api.put).mockResolvedValue({ data: { following: true } });
    const user = userEvent.setup();
    await open(
      ficha({
        viewer: notInterested,
        backing: {
          id: 'club',
          name: 'Club de Programación',
          eventCount: 2,
          followerCount: 0,
          following: false,
        },
      }),
    );
    const organizer = screen.getByRole('region', { name: 'Quién organiza' });
    expect(organizer).toHaveTextContent('Club de Programación');
    expect(organizer).not.toHaveTextContent('Publicado por la comunidad');
    await user.click(within(organizer).getByRole('button', { name: 'Seguir' }));
    expect(await within(organizer).findByRole('button', { name: 'Siguiendo' })).toBeEnabled();
    expect(api.put).toHaveBeenCalledWith('/events/event-1/organizer-follow');
  });

  it('shows verified backing without a follow control in author-only review', async () => {
    signIn();
    await open(
      ficha({
        viewer: { ...notInterested, isAuthor: true },
        status: 'PENDING_REVIEW',
        organizerFollowUnavailable: true,
        backing: { id: 'club', name: 'Club', eventCount: 0, followerCount: 0, following: false },
      }),
    );
    const organizer = screen.getByRole('region', { name: 'Quién organiza' });
    expect(organizer).toHaveTextContent('Club');
    expect(within(organizer).queryByRole('button', { name: 'Seguir' })).not.toBeInTheDocument();
  });

  it('Unmark: the count goes back to 4', async () => {
    signIn();
    vi.mocked(api.delete).mockResolvedValue({ data: { interested: false, interestCount: 4 } });
    const user = userEvent.setup();
    await open(ficha({ interestCount: 5, viewer: { ...notInterested, interested: true } }));

    const interest = screen.getByRole('button', { name: 'Me interesa' });
    expect(interest).toHaveAttribute('aria-pressed', 'true');
    await user.click(interest);

    await waitFor(() => expect(interest).toHaveAttribute('aria-pressed', 'false'));
    expect(screen.getByText('4 interesados')).toBeInTheDocument();
    expect(vi.mocked(api.delete).mock.calls).toEqual([['/events/event-1/interest']]);
    expect(api.put).not.toHaveBeenCalled();
  });

  it('rolls Me interesa back with a message when the API refuses it', async () => {
    signIn();
    vi.mocked(api.put).mockRejectedValue({ response: { status: 500 } });
    const user = userEvent.setup();
    await open(ficha({ interestCount: 4, viewer: notInterested }));

    const interest = screen.getByRole('button', { name: 'Me interesa' });
    await user.click(interest);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos guardar tu Me interesa. Probá de nuevo.',
    );
    expect(interest).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('4 interesados')).toBeInTheDocument();
  });

  it.each([
    ['marking', 'put', { ...notInterested }, 4],
    ['unmarking', 'delete', { ...notInterested, interested: true }, 5],
  ] as const)(
    'says why a silenced account cannot change Me interesa when %s, and rolls it back',
    async (_case, method, viewer, count) => {
      signIn();
      const message = 'Estás silenciado hasta el 03/12/2026';
      vi.mocked(api[method]).mockRejectedValue({
        response: { status: 403, data: { code: 'ACCOUNT_MUTED', message } },
      });
      const user = userEvent.setup();
      await open(ficha({ interestCount: count, viewer }));

      const interest = screen.getByRole('button', { name: 'Me interesa' });
      await user.click(interest);

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(interest).toHaveAttribute('aria-pressed', String(viewer.interested));
      expect(screen.getByText(`${count} interesados`)).toBeInTheDocument();
    },
  );

  it('Author marks their own evento: no Me interesa, no Reportar, but Guardar and Editar', async () => {
    signIn();
    await open(ficha({ viewer: { isAuthor: true, interested: false, saved: false } }));

    expect(screen.queryByRole('button', { name: 'Me interesa' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reportar' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Editar' })).toHaveAttribute(
      'href',
      '/eventos/event-1/editar',
    );
    expect(screen.getByText('4 interesados')).toBeInTheDocument();
  });

  it('tells the author their evento waits for revisión previa, with its reason', async () => {
    signIn();
    await open(
      ficha({
        viewer: { isAuthor: true, interested: false, saved: false },
        status: 'PENDING_REVIEW',
        reviewReason: 'URL_SHORTENER',
      }),
    );

    const notice = screen.getByRole('status', { name: 'Estado del evento' });
    expect(notice).toHaveTextContent('En revisión previa');
    expect(notice).toHaveTextContent(priorReviewReasonText.URL_SHORTENER);
  });

  it('tells the author of a resubmitted evento that it was sent again', async () => {
    signIn();
    await open(
      ficha({
        viewer: { isAuthor: true, interested: false, saved: false },
        status: 'PENDING_REVIEW',
        reviewReason: 'RESUBMITTED',
      }),
    );

    const notice = screen.getByRole('status', { name: 'Estado del evento' });
    expect(notice).toHaveTextContent('En revisión previa');
    expect(notice).toHaveTextContent(
      'Lo reenviaste: moderación lo revisa de nuevo antes de publicarlo.',
    );
    expect(notice).not.toHaveTextContent('RESUBMITTED');
  });

  it('«Author opens a rejected evento»: says to correct it and send it again, nothing about appealing', async () => {
    signIn();
    await open(
      ficha({
        viewer: { isAuthor: true, interested: false, saved: false },
        status: 'REJECTED',
        reviewReason: null,
      }),
    );

    const notice = screen.getByRole('status', { name: 'Estado del evento' });
    expect(notice).toHaveTextContent('Rechazado en la revisión previa: no se publicó.');
    expect(notice).toHaveTextContent(
      'Corregí el evento desde Editar y guardalo: vuelve a revisión previa.',
    );
    expect(notice).not.toHaveTextContent(/apela/i);
  });

  it('tells the author their evento was retirado and where to read why and appeal', async () => {
    signIn();
    await open(
      ficha({
        viewer: { isAuthor: true, interested: false, saved: false },
        status: 'REMOVED',
        reviewReason: null,
      }),
    );

    const notice = screen.getByRole('status', { name: 'Estado del evento' });
    expect(notice).toHaveTextContent('Retirado');
    expect(notice).toHaveTextContent('El motivo y cómo apelar están en Mis envíos.');
    expect(within(notice).getByRole('link', { name: 'Mis envíos' })).toHaveAttribute(
      'href',
      '/profile/me#mis-envios',
    );
  });

  it('shows no status notice for a published evento', async () => {
    signIn();
    await open(
      ficha({
        viewer: { isAuthor: true, interested: false, saved: false },
        status: 'PUBLISHED',
        reviewReason: null,
      }),
    );

    expect(screen.queryByRole('status', { name: 'Estado del evento' })).not.toBeInTheDocument();
  });

  it('offers no Editar to anyone but the author', async () => {
    signIn();
    await open(ficha({ viewer: notInterested }));

    expect(screen.queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument();
  });

  it('Visitor activates Me interesa: asked to sign in and returned to this ficha, nothing sent', async () => {
    await open(ficha({ viewer: null }));

    const signInHref = `/auth/login?redirect=${encodeURIComponent('/eventos/event-1?date=date-2')}`;
    expect(screen.getByRole('link', { name: 'Me interesa' })).toHaveAttribute('href', signInHref);
    expect(screen.getByRole('link', { name: 'Guardar' })).toHaveAttribute('href', signInHref);
    expect(screen.queryByRole('button', { name: 'Me interesa' })).not.toBeInTheDocument();
    expect(api.put).not.toHaveBeenCalled();
    expect(api.delete).not.toHaveBeenCalled();
  });

  it('Student saves an evento: Guardar shows it saved and the count does not change', async () => {
    signIn();
    vi.mocked(api.put).mockResolvedValue({ data: { saved: true } });
    const user = userEvent.setup();
    await open(ficha({ interestCount: 4, viewer: notInterested }));

    const save = screen.getByRole('button', { name: 'Guardar' });
    await user.click(save);

    await waitFor(() => expect(save).toHaveAttribute('aria-pressed', 'true'));
    expect(vi.mocked(api.put).mock.calls).toEqual([['/events/event-1/save']]);
    expect(screen.getByText('4 interesados')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Me interesa' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('unsaves a saved evento, and rolls back with a message on failure', async () => {
    signIn();
    vi.mocked(api.delete).mockRejectedValue({ response: { status: 500 } });
    const user = userEvent.setup();
    await open(ficha({ viewer: { ...notInterested, saved: true } }));

    const save = screen.getByRole('button', { name: 'Guardar' });
    expect(save).toHaveAttribute('aria-pressed', 'true');
    await user.click(save);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos actualizar Guardados. Probá de nuevo.',
    );
    expect(vi.mocked(api.delete).mock.calls).toEqual([['/events/event-1/save']]);
    expect(save).toHaveAttribute('aria-pressed', 'true');
  });

  it('Compartir opens the share sheet with the ficha link when the browser has one', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    await open(ficha());

    await user.click(screen.getByRole('button', { name: 'Compartir' }));

    expect(share.mock.calls).toEqual([
      [{ title: 'Jornada de Programación Competitiva', url: fichaUrl() }],
    ]);
    expect(writeText).not.toHaveBeenCalled();
  });

  it('a cancelled share sheet is not an error', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('Cancelado', 'AbortError'));
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    const user = userEvent.setup();
    await open(ficha());

    await user.click(screen.getByRole('button', { name: 'Compartir' }));

    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(/No se pudo compartir/)).not.toBeInTheDocument();
    expect(screen.queryByText('Link copiado')).not.toBeInTheDocument();
  });

  it('Share on desktop without a share sheet: the link is copied and the page confirms it', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
    await open(ficha());

    await user.click(screen.getByRole('button', { name: 'Compartir' }));

    expect(writeText.mock.calls).toEqual([[fichaUrl()]]);
    expect(await screen.findByText('Link copiado')).toBeInTheDocument();
  });

  it('Student reports an evento for «No está relacionado con la vida universitaria»', async () => {
    signIn();
    vi.mocked(api.post).mockResolvedValue({ data: { status: 'RECEIVED' } });
    const user = userEvent.setup();
    await open(ficha({ viewer: notInterested }));

    await user.click(screen.getByRole('button', { name: 'Reportar' }));
    await user.selectOptions(screen.getByLabelText('Motivo'), 'NO_RELACIONADO');
    expect(
      screen.getByRole('option', { name: 'No está relacionado con la vida universitaria' }),
    ).toHaveProperty('selected', true);
    await user.click(screen.getByRole('button', { name: 'Enviar reporte' }));

    await waitFor(() =>
      expect(vi.mocked(api.post).mock.calls).toEqual([
        ['/reports', { targetType: 'EVENT', targetId: 'event-1', reason: 'NO_RELACIONADO' }],
      ]),
    );
    expect(await screen.findByText('Gracias. Moderación va a revisarlo.')).toBeInTheDocument();
  });

  it('sends a visitor who wants to report to sign in and back to this ficha', async () => {
    await open(ficha({ viewer: null }));

    expect(screen.getByRole('link', { name: 'Iniciá sesión para reportar' })).toHaveAttribute(
      'href',
      `/auth/login?redirect=${encodeURIComponent('/eventos/event-1?date=date-2')}`,
    );
  });

  it.each([404, 400])(
    'shows the evento as not available when the API answers %i',
    async (status) => {
      serve('/events/event-1?date=date-2', { response: { status } });
      render(
        <ToastProvider>
          <EventFicha dateId="date-2" id="event-1" />
        </ToastProvider>,
      );

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Este evento no está disponible' }),
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Ver eventos' })).toHaveAttribute('href', '/eventos');
    },
  );

  it('offers a retry when the ficha fails to load', async () => {
    vi.mocked(api.get)
      .mockRejectedValueOnce({ response: { status: 500 } })
      .mockResolvedValueOnce({ data: ficha() });
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <EventFicha dateId="date-2" id="event-1" />
      </ToastProvider>,
    );

    await user.click(await screen.findByRole('button', { name: 'Reintentar' }));

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Jornada de Programación Competitiva',
      }),
    ).toBeInTheDocument();
    expect(vi.mocked(api.get).mock.calls).toEqual([
      ['/events/event-1?date=date-2'],
      ['/events/event-1?date=date-2'],
    ]);
  });
});
