import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import type { User } from '@/types/auth';

import { FI, fillValidEvent, flyer, jujuyDay, stubObjectUrls } from './event-form.test-helpers';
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
  stubObjectUrls();
  useAuthStore.setState({ isLoading: false, user: currentUser });
});

afterEach(() => {
  cleanup();
  useAuthStore.setState({ isLoading: true, user: null });
});

describe('NewEventForm', () => {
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
      audience: 'UNIVERSITY',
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

  it('shows what the server refused when the form let it through', async () => {
    vi.mocked(api.post).mockRejectedValue(
      refusal(400, {
        message: ['images.1: no pudimos leer la imagen. Subí un archivo JPG, PNG o WebP.'],
      }),
    );

    await publishValidEvent([flyer('flyer.png')]);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'images.1: no pudimos leer la imagen. Subí un archivo JPG, PNG o WebP.',
    );
    expect(screen.getByLabelText('Nombre del evento')).toHaveValue('Taller de Git');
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
});
