import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import type { User } from '@/types/auth';

import { EVENT_DRAFT_KEY, EVENT_DRAFT_VERSION } from './event-draft';
import {
  DESCRIPTION,
  FI,
  fecha,
  fillFecha,
  fillValidEvent,
  flyer,
  jujuyDay,
  stubObjectUrls,
} from './event-form.test-helpers';
import { NewEventForm } from './NewEventForm';

const navigation = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock('next/navigation', () => ({ useRouter: () => navigation }));

vi.mock('@/lib/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }));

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

const refusal = (status: number, data: Record<string, unknown>) => ({ response: { status, data } });

const draftValues = {
  title: 'Taller de Git',
  description: DESCRIPTION,
  category: 'WORKSHOP',
  facultyId: FI.id,
  audience: 'UNIVERSITY',
  modality: 'IN_PERSON',
  place: 'Aula 15',
  onlineUrl: '',
  registrationUrl: 'https://forms.example.com/git',
  capacity: '40',
  cost: 'FREE',
  priceNote: '',
  dates: [{ date: jujuyDay(7), startTime: '17:30', endTime: '20:30' }],
};

function storeDraft(ownerId = currentUser.id, organizationId?: string) {
  localStorage.setItem(
    EVENT_DRAFT_KEY,
    JSON.stringify({
      version: EVENT_DRAFT_VERSION,
      ownerId,
      values: { ...draftValues, organizationId },
    }),
  );
}

const storedDraft = () => JSON.parse(localStorage.getItem(EVENT_DRAFT_KEY) ?? 'null') as unknown;
const draftNotice = () => screen.queryByText('Tenés un borrador guardado');

async function publishValidEvent(images: File[] = []) {
  const user = userEvent.setup();
  render(<NewEventForm />);
  if (images.length > 0) await user.upload(screen.getByLabelText('Agregar imagen'), images);
  await fillValidEvent(user);
  await user.click(screen.getByRole('button', { name: 'Publicar evento' }));
}

beforeEach(() => {
  navigation.push.mockReset();
  vi.mocked(api.get).mockImplementation((path) =>
    path === '/institutions'
      ? Promise.resolve({ data: institutions })
      : Promise.reject(new Error(`Unexpected request: ${path}`)),
  );
  vi.mocked(api.post).mockReset();
  localStorage.clear();
  stubObjectUrls();
  useAuthStore.setState({ isLoading: false, user: currentUser });
});

afterEach(() => {
  cleanup();
  useAuthStore.setState({ isLoading: true, user: null });
});

describe('NewEventForm', () => {
  it('publishes for a selected verified agrupación but keeps the personal default', async () => {
    vi.mocked(api.get).mockImplementation(async (path) => ({
      data:
        path === '/organizations/eligible'
          ? [{ id: 'club', name: 'Club de Programación' }]
          : institutions,
    }));
    vi.mocked(api.post).mockResolvedValue({
      data: { event: { id: 'event-new' }, outcome: 'PUBLISHED' },
    });
    const user = userEvent.setup();
    render(<NewEventForm />);
    const select = await screen.findByRole('combobox', { name: 'Publicar en nombre de' });
    expect(select).toHaveValue('');
    await user.selectOptions(select, 'club');
    await fillValidEvent(user);
    await user.click(screen.getByRole('button', { name: 'Publicar evento' }));
    const payload = (vi.mocked(api.post).mock.calls[0][1] as FormData).get('payload') as string;
    expect(JSON.parse(payload)).toMatchObject({ organizationId: 'club' });
  });
  it('publishes the evento with its flyers and opens its ficha', async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: { event: { id: 'event-new' }, outcome: 'PUBLISHED', reason: null },
    });
    const cover = flyer('portada.png');
    const second = flyer('segunda.webp', 'image/webp');

    await publishValidEvent([cover, second]);

    await waitFor(() => expect(navigation.push).toHaveBeenCalledWith('/eventos/event-new'));
    const [path, body] = vi.mocked(api.post).mock.calls[0];
    expect(path).toBe('/events');
    const form = body as FormData;
    expect(JSON.parse(form.get('payload') as string)).toMatchObject({
      title: 'Taller de Git',
      category: 'WORKSHOP',
      facultyId: FI.id,
      audience: 'OPEN',
      modality: 'IN_PERSON',
      place: 'Aula 15',
      dates: [{ startsAt: `${jujuyDay(7)}T17:30:00-03:00` }],
      confirmed: true,
    });
    expect(form.getAll('images')).toEqual([cover, second]);
  });

  it.each([
    ['REPEATED_EVENT_REMOVALS', /Ya se retiraron otros eventos tuyos/],
    ['URL_SHORTENER', /El evento tiene un link acortado/],
  ])('confirms an evento in revisión previa with its reason (%s)', async (reason, text) => {
    vi.mocked(api.post).mockResolvedValue({
      data: { event: { id: 'event-new' }, outcome: 'PENDING_REVIEW', reason },
    });

    await publishValidEvent();

    expect(await screen.findByRole('heading', { name: 'En revisión previa' })).toBeInTheDocument();
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(
      screen.getByText('Tu evento se va a ver cuando moderación lo revise.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver mis envíos' })).toHaveAttribute(
      'href',
      '/profile/me#mis-envios',
    );
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it('refuses a duplicate, linking to the evento already published', async () => {
    vi.mocked(api.post).mockRejectedValue(
      refusal(409, {
        code: 'DUPLICATE_EVENT',
        eventId: 'event-old',
        message: 'Ya publicaste este evento para esa fecha',
      }),
    );

    await publishValidEvent();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ya publicaste este evento para esa fecha.',
    );
    expect(screen.getByRole('link', { name: 'Ver el evento que ya publicaste' })).toHaveAttribute(
      'href',
      '/eventos/event-old',
    );
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it('says when the account can publish again after 5 eventos in a day', async () => {
    vi.mocked(api.post).mockRejectedValue(
      refusal(429, { code: 'EVENT_LIMIT', retryAt: '2026-12-01T20:30:00.000Z' }),
    );

    await publishValidEvent();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Llegaste al límite de 5 eventos por día. Podés volver a publicar desde el 01/12 a las 17:30.',
    );
  });

  it('shows what the server refused when the form let it through, without the field names', async () => {
    vi.mocked(api.post).mockRejectedValue(
      refusal(400, {
        message: [
          'images.1: no pudimos leer la imagen. Subí un archivo JPG, PNG o WebP.',
          'priceNote: un evento gratis no lleva precio',
        ],
      }),
    );

    await publishValidEvent([flyer('flyer.png')]);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'no pudimos leer la imagen. Subí un archivo JPG, PNG o WebP., un evento gratis no lleva precio',
    );
    expect(alert).not.toHaveTextContent('images.1');
    expect(alert).not.toHaveTextContent('priceNote');
    expect(screen.getByLabelText('Nombre del evento')).toHaveValue('Taller de Git');
  });

  it('shows a single server refusal without its field name', async () => {
    vi.mocked(api.post).mockRejectedValue(
      refusal(400, {
        message: 'capacity: el cupo tiene que ser un número entero de 1 a 2147483647',
      }),
    );

    await publishValidEvent();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /^el cupo tiene que ser un número entero de 1 a 2147483647$/,
    );
  });

  it('«Facultades fail to load»: says so and offers «Reintentar», which loads them again', async () => {
    let institutionsRead: () => Promise<unknown> = () => Promise.reject(new Error('network'));
    vi.mocked(api.get).mockClear();
    vi.mocked(api.get).mockImplementation((path) =>
      path === '/institutions'
        ? institutionsRead()
        : Promise.reject(new Error(`Unexpected request: ${path}`)),
    );
    const user = userEvent.setup();
    render(<NewEventForm />);

    expect(await screen.findByText('No pudimos cargar las facultades.')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Facultad' })).not.toBeInTheDocument();
    institutionsRead = () => Promise.resolve({ data: institutions });
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('option', { name: FI.label })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Facultad' })).toBeInTheDocument();
    expect(screen.queryByText('No pudimos cargar las facultades.')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
    expect(vi.mocked(api.get).mock.calls.filter(([path]) => path === '/institutions')).toHaveLength(
      2,
    );
  });

  it('asks a signed-out visitor to sign in and come back to the form', () => {
    useAuthStore.setState({ isLoading: false, user: null });
    render(<NewEventForm />);

    expect(
      screen.getByRole('heading', { name: 'Iniciá sesión para publicar un evento' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Iniciar sesión' })).toHaveAttribute(
      'href',
      `/auth/login?redirect=${encodeURIComponent('/eventos/nuevo')}`,
    );
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
  });

  it('waits for the session before deciding', () => {
    useAuthStore.setState({ isLoading: true, user: null });
    render(<NewEventForm />);

    expect(screen.getByText('Cargando tu sesión…')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Iniciar sesión' })).not.toBeInTheDocument();
  });

  describe('local draft', () => {
    it('preserves a restored organizer on save until eligibility is known', async () => {
      storeDraft(currentUser.id, 'club');
      let finishEligibility!: (response: { data: { id: string; name: string }[] }) => void;
      const eligibility = new Promise<{ data: { id: string; name: string }[] }>((resolve) => {
        finishEligibility = resolve;
      });
      vi.mocked(api.get).mockImplementation((path) =>
        path === '/organizations/eligible' ? eligibility : Promise.resolve({ data: institutions }),
      );

      const user = userEvent.setup();
      const first = render(<NewEventForm />);
      await user.click(screen.getByRole('button', { name: 'Restaurar' }));
      expect(api.get).toHaveBeenCalledWith('/organizations/eligible');
      expect(
        screen.queryByRole('combobox', { name: 'Publicar en nombre de' }),
      ).not.toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Guardar borrador' }));
      expect(storedDraft()).toMatchObject({ values: { organizationId: 'club' } });

      first.unmount();
      render(<NewEventForm />);
      await user.click(screen.getByRole('button', { name: 'Restaurar' }));
      finishEligibility({ data: [{ id: 'another-club', name: 'Otro club' }] });
      expect(await screen.findByRole('combobox', { name: 'Publicar en nombre de' })).toHaveValue(
        '',
      );
      await user.click(screen.getByRole('button', { name: 'Guardar borrador' }));
      expect(storedDraft()).not.toHaveProperty('values.organizationId');
    });

    it('restores the saved organizer choice if it is still eligible', async () => {
      vi.mocked(api.get).mockImplementation((path) =>
        Promise.resolve({
          data: path === '/organizations/eligible' ? [{ id: 'club', name: 'Club' }] : institutions,
        }),
      );
      const user = userEvent.setup();
      const first = render(<NewEventForm />);
      await user.selectOptions(
        await screen.findByRole('combobox', { name: 'Publicar en nombre de' }),
        'club',
      );
      await user.click(screen.getByRole('button', { name: 'Guardar borrador' }));
      first.unmount();
      render(<NewEventForm />);
      await user.click(screen.getByRole('button', { name: 'Restaurar' }));
      expect(await screen.findByRole('combobox', { name: 'Publicar en nombre de' })).toHaveValue(
        'club',
      );
    });

    it('saves what is typed in this browser, without validating it or keeping the images', async () => {
      const user = userEvent.setup();
      render(<NewEventForm />);

      await user.upload(screen.getByLabelText('Agregar imagen'), flyer('portada.png'));
      await user.type(screen.getByLabelText('Nombre del evento'), 'Taller de Git');
      await fillFecha(user, 1, { date: jujuyDay(7), start: '17:30' });
      await user.click(screen.getByRole('checkbox', { name: /Es un evento real/ }));
      await user.click(screen.getByRole('button', { name: 'Guardar borrador' }));

      expect(await screen.findByText('Borrador guardado')).toBeInTheDocument();
      expect(storedDraft()).toEqual({
        version: EVENT_DRAFT_VERSION,
        ownerId: currentUser.id,
        values: {
          title: 'Taller de Git',
          description: '',
          category: '',
          facultyId: '',
          audience: '',
          modality: '',
          place: '',
          onlineUrl: '',
          registrationUrl: '',
          capacity: '',
          cost: '',
          priceNote: '',
          dates: [{ date: jujuyDay(7), startTime: '17:30', endTime: '' }],
        },
      });
      expect(screen.queryByText(/Escribí una descripción/)).not.toBeInTheDocument();
      expect(api.post).not.toHaveBeenCalled();
    });

    it('offers the saved draft on return and restores it only when asked', async () => {
      storeDraft();
      const user = userEvent.setup();
      render(<NewEventForm />);

      expect(draftNotice()).toBeInTheDocument();
      expect(screen.getByLabelText('Nombre del evento')).toHaveValue('');
      await screen.findByRole('option', { name: FI.label });

      await user.click(screen.getByRole('button', { name: 'Restaurar' }));

      expect(screen.getByLabelText('Nombre del evento')).toHaveValue('Taller de Git');
      expect(screen.getByLabelText('Descripción')).toHaveValue(DESCRIPTION);
      expect(screen.getByLabelText('Taller')).toBeChecked();
      expect(within(fecha(1)).getByLabelText('Día')).toHaveValue(jujuyDay(7));
      expect(within(fecha(1)).getByLabelText('Empieza')).toHaveValue('17:30');
      expect(within(fecha(1)).getByLabelText('Termina')).toHaveValue('20:30');
      expect(screen.getByLabelText('Presencial')).toBeChecked();
      expect(screen.getByLabelText('Facultad')).toHaveValue(FI.id);
      expect(screen.getByLabelText('Aula o espacio')).toHaveValue('Aula 15');
      expect(screen.queryByRole('radio', { name: 'Toda la universidad' })).not.toBeInTheDocument();
      expect(screen.getByRole('radio', { name: 'Mi facultad' })).not.toBeChecked();
      expect(screen.getByRole('radio', { name: 'Abierto a todos' })).not.toBeChecked();
      expect(screen.getByLabelText('Link de inscripción')).toHaveValue(
        'https://forms.example.com/git',
      );
      expect(screen.getByLabelText('Cupo')).toHaveValue(40);
      expect(screen.getByLabelText('Gratis')).toBeChecked();
      expect(screen.getByRole('checkbox', { name: /Es un evento real/ })).not.toBeChecked();
      expect(draftNotice()).not.toBeInTheDocument();
      expect(storedDraft()).toMatchObject({ ownerId: currentUser.id, values: draftValues });
    });

    it('discards the saved draft when asked', async () => {
      storeDraft();
      const user = userEvent.setup();
      render(<NewEventForm />);

      await user.click(screen.getByRole('button', { name: 'Descartar' }));

      expect(draftNotice()).not.toBeInTheDocument();
      expect(screen.getByLabelText('Nombre del evento')).toHaveValue('');
      expect(localStorage.getItem(EVENT_DRAFT_KEY)).toBeNull();
    });

    it('offers no draft saved by another account, and removes it', () => {
      storeDraft('author-2');
      render(<NewEventForm />);

      expect(draftNotice()).not.toBeInTheDocument();
      expect(localStorage.getItem(EVENT_DRAFT_KEY)).toBeNull();
    });

    it.each([
      ['PUBLISHED', () => expect(navigation.push).toHaveBeenCalledWith('/eventos/event-new')],
      [
        'PENDING_REVIEW',
        () => expect(screen.getByRole('heading', { name: 'En revisión previa' })).toBeVisible(),
      ],
    ])('clears the draft once the evento is accepted (%s)', async (outcome, accepted) => {
      storeDraft();
      vi.mocked(api.post).mockResolvedValue({
        data: {
          event: { id: 'event-new' },
          outcome,
          reason: outcome === 'PENDING_REVIEW' ? 'URL_SHORTENER' : null,
        },
      });

      await publishValidEvent();

      await waitFor(accepted);
      expect(localStorage.getItem(EVENT_DRAFT_KEY)).toBeNull();
    });

    it('keeps the draft when the evento is refused', async () => {
      storeDraft();
      vi.mocked(api.post).mockRejectedValue(
        refusal(409, {
          code: 'DUPLICATE_EVENT',
          eventId: 'event-old',
          message: 'Ya publicaste este evento para esa fecha',
        }),
      );

      await publishValidEvent();

      expect(await screen.findByRole('alert')).toBeInTheDocument();
      expect(storedDraft()).toMatchObject({ ownerId: currentUser.id, values: draftValues });
    });
  });
});
