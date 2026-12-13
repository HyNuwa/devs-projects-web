import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/ui';
import { api } from '@/lib/api';
import { jujuyDateParts } from '@/lib/events-client';
import { useAuthStore } from '@/stores/authStore';
import type { User } from '@/types/auth';
import type { EditableEvent } from '@/types/events';

import { EditEventForm } from './EditEventForm';
import { DESCRIPTION, FI, fecha, flyer, jujuyDay, stubObjectUrls } from './event-form.test-helpers';

const navigation = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock('next/navigation', () => ({ useRouter: () => navigation }));

vi.mock('@/lib/api', () => ({
  api: { delete: vi.fn(), get: vi.fn(), patch: vi.fn(), post: vi.fn() },
}));

const ID = 'event-1';
const API = 'http://localhost:3001';

const currentUser: User = {
  id: 'author-1',
  username: 'max',
  email: 'max@example.com',
  role: 'USER',
  displayName: 'Max',
  bio: null,
  avatarUrl: null,
  emailVerified: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const institutions = [
  {
    id: 'university-unju',
    name: 'Universidad Nacional de Jujuy',
    shortName: 'UNJU',
    faculties: [{ id: FI.id, name: 'Facultad de Ingeniería', shortName: 'FI', careers: [] }],
  },
];

const MINUTE_MS = 60_000;
/** A fecha that started an hour ago, on a whole minute, ending in an hour. */
const startedAt = new Date(Math.floor((Date.now() - 60 * MINUTE_MS) / MINUTE_MS) * MINUTE_MS);
const startedFecha = {
  id: 'date-started',
  startsAt: startedAt.toISOString(),
  endsAt: new Date(startedAt.getTime() + 120 * MINUTE_MS).toISOString(),
};
const nextDay = jujuyDay(10);
const nextFecha = {
  id: 'date-next',
  startsAt: new Date(`${nextDay}T17:30:00-03:00`).toISOString(),
  endsAt: new Date(`${nextDay}T20:30:00-03:00`).toISOString(),
};
const flyerPath = (position: number) => `/uploads/events/${ID}/${position}.webp`;

const editable: EditableEvent = {
  id: ID,
  title: 'Taller de Git',
  description: DESCRIPTION,
  category: 'WORKSHOP',
  facultyId: FI.id,
  audience: 'UNIVERSITY',
  modality: 'IN_PERSON',
  place: 'Aula 15',
  onlineUrl: null,
  registrationUrl: 'https://forms.example.com/git',
  capacity: 40,
  isFree: true,
  priceNote: null,
  dates: [startedFecha, nextFecha],
  images: [
    { position: 0, path: flyerPath(0) },
    { position: 1, path: flyerPath(1) },
  ],
  status: 'PUBLISHED',
  reviewReason: null,
};

/** The payload the form sends when nothing was changed. */
const unchangedInput = {
  title: 'Taller de Git',
  description: DESCRIPTION,
  category: 'WORKSHOP',
  facultyId: FI.id,
  audience: 'UNIVERSITY',
  modality: 'IN_PERSON',
  place: 'Aula 15',
  registrationUrl: 'https://forms.example.com/git',
  capacity: 40,
  isFree: true,
  dates: [
    { startsAt: startedFecha.startsAt, endsAt: startedFecha.endsAt },
    { startsAt: nextFecha.startsAt, endsAt: nextFecha.endsAt },
  ],
  confirmed: true,
};

const refusal = (status: number, data: Record<string, unknown> = {}) => ({
  response: { status, data },
});

let editRead: () => Promise<unknown>;
let flyerRead: (url: string) => Promise<unknown>;

function serve() {
  vi.mocked(api.get).mockImplementation((url: string) => {
    if (url === '/institutions') return Promise.resolve({ data: institutions });
    if (url === `/events/${ID}/edit`) return editRead();
    if (url.startsWith(`${API}/uploads/`)) return flyerRead(url);
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });
}

function renderPage() {
  return render(
    <ToastProvider>
      <EditEventForm id={ID} />
    </ToastProvider>,
  );
}

async function openForm() {
  const user = userEvent.setup();
  renderPage();
  await screen.findByRole('form', { name: 'Editar evento' });
  await screen.findByRole('option', { name: FI.label });
  return user;
}

const save = () => screen.getByRole('button', { name: 'Guardar cambios' });

function sentEdit() {
  const [path, body] = vi.mocked(api.patch).mock.calls[0];
  const form = body as FormData;
  return {
    path,
    payload: JSON.parse(form.get('payload') as string) as Record<string, unknown>,
    images: form.getAll('images') as File[],
  };
}

beforeEach(() => {
  navigation.push.mockReset();
  vi.mocked(api.get).mockReset();
  vi.mocked(api.patch).mockReset();
  vi.mocked(api.delete).mockReset();
  vi.mocked(api.patch).mockResolvedValue({
    data: { event: { id: ID }, outcome: 'UPDATED', reason: null },
  });
  editRead = () => Promise.resolve({ data: editable });
  flyerRead = (url) =>
    Promise.resolve({
      data: new Blob([new Uint8Array(url.endsWith('0.webp') ? 10 : 11)], {
        type: 'image/webp',
      }),
    });
  serve();
  stubObjectUrls();
  useAuthStore.setState({ isLoading: false, user: currentUser });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  useAuthStore.setState({ isLoading: true, user: null });
});

describe('EditEventForm', () => {
  it('starts from the author’s evento, the started fecha and the flyers included', async () => {
    await openForm();

    expect(api.get).toHaveBeenCalledWith(`/events/${ID}/edit`);
    expect(screen.getByLabelText('Nombre del evento')).toHaveValue('Taller de Git');
    expect(screen.getByLabelText('Taller')).toBeChecked();
    expect(screen.getByLabelText('Descripción')).toHaveValue(DESCRIPTION);
    const started = jujuyDateParts(startedFecha.startsAt);
    const startedEnd = jujuyDateParts(startedFecha.endsAt);
    expect(within(fecha(1)).getByLabelText('Día')).toHaveValue(started.date);
    expect(within(fecha(1)).getByLabelText('Empieza')).toHaveValue(started.time);
    expect(within(fecha(1)).getByLabelText('Termina')).toHaveValue(startedEnd.time);
    expect(within(fecha(2)).getByLabelText('Día')).toHaveValue(nextDay);
    expect(within(fecha(2)).getByLabelText('Empieza')).toHaveValue('17:30');
    expect(within(fecha(2)).getByLabelText('Termina')).toHaveValue('20:30');
    expect(screen.getByLabelText('Presencial')).toBeChecked();
    expect(screen.getByLabelText('Facultad')).toHaveValue(FI.id);
    expect(screen.getByLabelText('Aula o espacio')).toHaveValue('Aula 15');
    expect(screen.getByLabelText('Toda la universidad')).toBeChecked();
    expect(screen.getByLabelText('Link de inscripción')).toHaveValue(
      'https://forms.example.com/git',
    );
    expect(screen.getByLabelText('Cupo')).toHaveValue(40);
    expect(screen.getByLabelText('Gratis')).toBeChecked();

    const flyers = within(screen.getByRole('list', { name: 'Imágenes del evento' }));
    expect(flyers.getAllByRole('img').map((image) => image.getAttribute('src'))).toEqual([
      `${API}${flyerPath(0)}`,
      `${API}${flyerPath(1)}`,
    ]);
    expect(screen.queryByRole('button', { name: 'Guardar borrador' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cancelar' })).toHaveAttribute(
      'href',
      `/eventos/${ID}`,
    );
    expect(save()).toBeInTheDocument();
  });

  it('«Author changes the place»: sends «Aula 8» with the started fecha unchanged and opens the ficha', async () => {
    const user = await openForm();

    await user.clear(screen.getByLabelText('Aula o espacio'));
    await user.type(screen.getByLabelText('Aula o espacio'), 'Aula 8');
    await user.click(save());

    await waitFor(() => expect(navigation.push).toHaveBeenCalledWith(`/eventos/${ID}`));
    expect(api.patch).toHaveBeenCalledWith(`/events/${ID}`, expect.any(FormData), {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    expect(sentEdit()).toEqual({
      path: `/events/${ID}`,
      payload: { ...unchangedInput, place: 'Aula 8' },
      images: [],
    });
    expect(api.get).not.toHaveBeenCalledWith(
      expect.stringContaining('/uploads/'),
      expect.anything(),
    );
  });

  it('reopens an overnight fecha as its row, with the next-day hint, and sends its instants unchanged', async () => {
    const overnight = {
      id: 'date-overnight',
      startsAt: new Date(`${nextDay}T22:00:00-03:00`).toISOString(),
      endsAt: new Date(`${jujuyDay(11)}T02:00:00-03:00`).toISOString(),
    };
    editRead = () => Promise.resolve({ data: { ...editable, dates: [overnight] } });
    const user = await openForm();

    expect(within(fecha(1)).getByLabelText('Día')).toHaveValue(nextDay);
    expect(within(fecha(1)).getByLabelText('Empieza')).toHaveValue('22:00');
    expect(within(fecha(1)).getByLabelText('Termina')).toHaveValue('02:00');
    expect(within(fecha(1)).getByText('Termina el día siguiente')).toBeInTheDocument();
    await user.click(save());

    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(1));
    const [sent] = sentEdit().payload.dates as { startsAt: string; endsAt: string }[];
    expect(new Date(sent.startsAt).toISOString()).toBe(overnight.startsAt);
    expect(new Date(sent.endsAt).toISOString()).toBe(overnight.endsAt);
  });

  describe('a fecha that ends two days later', () => {
    const longFecha = {
      id: 'date-long',
      startsAt: new Date(`${nextDay}T10:00:00-03:00`).toISOString(),
      endsAt: new Date(`${jujuyDay(12)}T12:00:00-03:00`).toISOString(),
    };
    /** «Termina el sábado 12 de diciembre», from the platform's own Spanish calendar. */
    const endHint = `Termina el ${new Intl.DateTimeFormat('es-AR', {
      timeZone: 'America/Argentina/Jujuy',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    })
      .format(new Date(longFecha.endsAt))
      .replace(',', '')}`;

    beforeEach(() => {
      editRead = () => Promise.resolve({ data: { ...editable, dates: [longFecha] } });
    });

    it('keeps its stored instants when saved untouched, saying the day it ends', async () => {
      const user = await openForm();

      expect(within(fecha(1)).getByLabelText('Empieza')).toHaveValue('10:00');
      expect(within(fecha(1)).getByLabelText('Termina')).toHaveValue('12:00');
      expect(within(fecha(1)).getByText(endHint)).toBeInTheDocument();
      expect(within(fecha(1)).getByLabelText('Termina')).toHaveAccessibleDescription(endHint);
      await user.click(save());

      await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(1));
      const [sent] = sentEdit().payload.dates as { startsAt: string; endsAt: string }[];
      expect(new Date(sent.startsAt).toISOString()).toBe(longFecha.startsAt);
      expect(new Date(sent.endsAt).toISOString()).toBe(longFecha.endsAt);
    });

    it('follows the row rules once its end time changes: 11:00 is the same day', async () => {
      const user = await openForm();

      const end = within(fecha(1)).getByLabelText('Termina');
      await user.clear(end);
      await user.type(end, '11:00');

      expect(within(fecha(1)).queryByText(/^Termina el/)).not.toBeInTheDocument();
      await user.click(save());

      await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(1));
      const [sent] = sentEdit().payload.dates as { startsAt: string; endsAt: string }[];
      expect(new Date(sent.startsAt).toISOString()).toBe(longFecha.startsAt);
      expect(new Date(sent.endsAt).toISOString()).toBe(
        new Date(`${nextDay}T11:00:00-03:00`).toISOString(),
      );
    });
  });

  it('refuses a started fecha once it is changed into the past', async () => {
    const user = await openForm();

    const day = within(fecha(1)).getByLabelText('Día');
    await user.clear(day);
    await user.type(day, jujuyDay(-2));
    await user.click(save());

    expect(
      await within(fecha(1)).findByText('La fecha 1 tiene que empezar en el futuro.'),
    ).toBeInTheDocument();
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('lets the author remove a started fecha', async () => {
    const user = await openForm();

    await user.click(within(fecha(1)).getByRole('button', { name: 'Quitar fecha 1' }));
    await user.click(save());

    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(1));
    expect(sentEdit().payload.dates).toEqual([unchangedInput.dates[1]]);
  });

  it('replaces the flyers with the full new set, in order, the kept ones downloaded again', async () => {
    const user = await openForm();

    await user.click(screen.getByRole('button', { name: 'Quitar imagen 2' }));
    await user.upload(screen.getByLabelText('Agregar imagen'), flyer('nuevo.png'));
    await user.click(save());

    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(1));
    expect(api.get).toHaveBeenCalledWith(`${API}${flyerPath(0)}`, { responseType: 'blob' });
    expect(api.get).not.toHaveBeenCalledWith(`${API}${flyerPath(1)}`, expect.anything());
    const { images, payload } = sentEdit();
    expect(images.map((image) => [image.name, image.type, image.size])).toEqual([
      ['0.webp', 'image/webp', 10],
      ['nuevo.png', 'image/png', 16],
    ]);
    expect(payload).toEqual(unchangedInput);
  });

  it('removes every flyer with `removeImages`', async () => {
    const user = await openForm();

    await user.click(screen.getByRole('button', { name: 'Quitar imagen 2' }));
    await user.click(screen.getByRole('button', { name: 'Quitar imagen 1' }));
    await user.click(save());

    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(1));
    expect(sentEdit()).toMatchObject({
      payload: { ...unchangedInput, removeImages: true },
      images: [],
    });
  });

  it('sends nothing when a kept flyer cannot be downloaded again', async () => {
    flyerRead = () => Promise.reject(new Error('network'));
    const user = await openForm();

    await user.upload(screen.getByLabelText('Agregar imagen'), flyer('nuevo.png'));
    await user.click(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos recuperar las imágenes que ya tenía el evento. Probá de nuevo.',
    );
    expect(api.patch).not.toHaveBeenCalled();
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it('confirms an edit sent back to revisión previa with its reason', async () => {
    vi.mocked(api.patch).mockResolvedValue({
      data: { event: { id: ID }, outcome: 'PENDING_REVIEW', reason: 'URL_SHORTENER' },
    });
    const user = await openForm();

    await user.click(save());

    expect(await screen.findByRole('heading', { name: 'En revisión previa' })).toBeInTheDocument();
    expect(screen.getByText(/El evento tiene un link acortado/)).toBeInTheDocument();
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it('refuses a duplicate as publishing does', async () => {
    vi.mocked(api.patch).mockRejectedValue(
      refusal(409, { code: 'DUPLICATE_EVENT', eventId: 'event-old', message: 'Duplicado' }),
    );
    const user = await openForm();

    await user.click(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ya publicaste este evento para esa fecha.',
    );
    expect(screen.getByRole('link', { name: 'Ver el evento que ya publicaste' })).toHaveAttribute(
      'href',
      '/eventos/event-old',
    );
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it('refuses a change that waits for a reportes decision, keeping the form', async () => {
    const message =
      'Este evento tiene reportes pendientes de revisión. Vas a poder hacer este cambio cuando moderación decida.';
    vi.mocked(api.patch).mockRejectedValue(refusal(409, { code: 'EVENT_UNDER_REPORT', message }));
    const user = await openForm();

    await user.clear(screen.getByLabelText('Link de inscripción'));
    await user.type(screen.getByLabelText('Link de inscripción'), 'https://bit.ly/x');
    await user.click(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByRole('form', { name: 'Editar evento' })).toBeInTheDocument();
    expect(screen.getByLabelText('Link de inscripción')).toHaveValue('https://bit.ly/x');
    expect(screen.queryByRole('heading', { name: 'En revisión previa' })).not.toBeInTheDocument();
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it('«Server refusal without a field name»: shows what the server refused in plain words', async () => {
    vi.mocked(api.patch).mockRejectedValue(
      refusal(400, { message: ['dates.0.startsAt: la fecha 1 tiene que empezar en el futuro'] }),
    );
    const user = await openForm();

    await user.click(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /^la fecha 1 tiene que empezar en el futuro$/,
    );
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it('«Fecha starts while the form is open»: saves it unchanged, judged when saving', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const opened = Math.floor(Date.now() / MINUTE_MS) * MINUTE_MS;
    vi.setSystemTime(opened);
    const soon = {
      id: 'date-soon',
      startsAt: new Date(opened + 30 * MINUTE_MS).toISOString(),
      endsAt: new Date(opened + 90 * MINUTE_MS).toISOString(),
    };
    editRead = () => Promise.resolve({ data: { ...editable, dates: [soon, nextFecha] } });
    const user = await openForm();

    vi.setSystemTime(opened + 45 * MINUTE_MS);
    await user.click(save());

    await waitFor(() => expect(navigation.push).toHaveBeenCalledWith(`/eventos/${ID}`));
    expect(sentEdit().payload.dates).toEqual([
      { startsAt: soon.startsAt, endsAt: soon.endsAt },
      unchangedInput.dates[1],
    ]);
    expect(
      screen.queryByText('La fecha 1 tiene que empezar en el futuro.'),
    ).not.toBeInTheDocument();
  });

  it('saves a stored paid evento without a price note with no cost chosen, as it was', async () => {
    editRead = () => Promise.resolve({ data: { ...editable, isFree: false, priceNote: null } });
    const user = await openForm();

    expect(screen.getByLabelText('Gratis')).not.toBeChecked();
    expect(screen.getByLabelText('Con costo')).not.toBeChecked();
    await user.click(save());

    await waitFor(() => expect(navigation.push).toHaveBeenCalledWith(`/eventos/${ID}`));
    expect(sentEdit().payload).toEqual(
      Object.fromEntries(Object.entries(unchangedInput).filter(([key]) => key !== 'isFree')),
    );
  });

  it('«Someone else tries to edit»: says only its author edits it, without the form', async () => {
    editRead = () =>
      Promise.reject(refusal(403, { message: 'Solo el autor puede editar este evento' }));
    renderPage();

    expect(
      await screen.findByRole('heading', { name: 'Solo quien publicó el evento puede editarlo' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver el evento' })).toHaveAttribute(
      'href',
      `/eventos/${ID}`,
    );
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
  });

  it.each([404, 400])('answers %s as an evento not found', async (status) => {
    editRead = () => Promise.reject(refusal(status));
    renderPage();

    expect(
      await screen.findByRole('heading', { name: 'Evento no encontrado' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver a eventos' })).toHaveAttribute(
      'href',
      '/eventos',
    );
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
  });

  it('reloads the editable event after a failed load when the author retries', async () => {
    editRead = vi
      .fn()
      .mockRejectedValueOnce(refusal(500))
      .mockResolvedValueOnce({ data: editable });
    const user = userEvent.setup();
    renderPage();

    const error = await screen.findByRole('alert');
    expect(
      within(error).getByRole('heading', { name: 'No pudimos cargar el evento' }),
    ).toBeVisible();
    expect(editRead).toHaveBeenCalledTimes(1);
    await user.click(within(error).getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('form', { name: 'Editar evento' })).toBeVisible();
    expect(screen.getByLabelText('Nombre del evento')).toHaveValue(editable.title);
    expect(editRead).toHaveBeenCalledTimes(2);
  });

  it('says a REMOVED evento cannot be edited, without the form', async () => {
    editRead = () => Promise.resolve({ data: { ...editable, status: 'REMOVED' } });
    renderPage();

    expect(
      await screen.findByText('Este evento fue retirado y no se puede editar.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Eliminar evento' })).toBeInTheDocument();
  });

  it('lets the author correct a REJECTED evento and resubmit it to revisión previa', async () => {
    editRead = () =>
      Promise.resolve({
        data: { ...editable, status: 'REJECTED', reviewReason: 'URL_SHORTENER' },
      });
    vi.mocked(api.patch).mockResolvedValue({
      data: { event: { id: ID }, outcome: 'PENDING_REVIEW', reason: 'RESUBMITTED' },
    });
    const user = await openForm();

    expect(screen.queryByText(/no se puede editar/)).not.toBeInTheDocument();
    await user.click(save());

    expect(await screen.findByRole('heading', { name: 'En revisión previa' })).toBeInTheDocument();
    expect(
      screen.getByText('Lo reenviaste: moderación lo revisa de nuevo antes de publicarlo.'),
    ).toBeInTheDocument();
    expect(sentEdit().payload).toEqual(unchangedInput);
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it('asks a signed-out visitor to sign in and come back to the edit', () => {
    useAuthStore.setState({ isLoading: false, user: null });
    renderPage();

    expect(
      screen.getByRole('heading', { name: 'Iniciá sesión para editar tu evento' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Iniciar sesión' })).toHaveAttribute(
      'href',
      `/auth/login?redirect=${encodeURIComponent(`/eventos/${ID}/editar`)}`,
    );
    expect(api.get).not.toHaveBeenCalledWith(`/events/${ID}/edit`);
  });

  describe('delete', () => {
    const openDialog = async () => {
      const user = await openForm();
      await user.click(screen.getByRole('button', { name: 'Eliminar evento' }));
      return {
        user,
        dialog: await screen.findByRole('dialog', { name: '¿Eliminar este evento?' }),
      };
    };

    it('«Author deletes an evento»: after confirming, deletes it and goes to Mis envíos', async () => {
      vi.mocked(api.delete).mockResolvedValue({ status: 204 });
      const { dialog, user } = await openDialog();

      expect(dialog).toHaveTextContent(
        'Deja de aparecer en el listado, en el calendario y en la búsqueda. No se puede deshacer.',
      );
      await user.click(within(dialog).getByRole('button', { name: 'Sí, eliminar evento' }));

      await waitFor(() => expect(navigation.push).toHaveBeenCalledWith('/profile/me#mis-envios'));
      expect(api.delete).toHaveBeenCalledWith(`/events/${ID}`);
      expect(await screen.findByText('Eliminaste el evento.')).toBeInTheDocument();
    });

    it('sends nothing when the author cancels', async () => {
      const { dialog, user } = await openDialog();

      await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(api.delete).not.toHaveBeenCalled();
      expect(navigation.push).not.toHaveBeenCalled();
    });

    it('stays when the delete fails, saying why', async () => {
      vi.mocked(api.delete).mockRejectedValue(refusal(500, { message: 'No pudimos eliminarlo' }));
      const { dialog, user } = await openDialog();

      await user.click(within(dialog).getByRole('button', { name: 'Sí, eliminar evento' }));

      expect(await within(dialog).findByRole('alert')).toHaveTextContent('No pudimos eliminarlo');
      expect(navigation.push).not.toHaveBeenCalled();
    });
  });
});
