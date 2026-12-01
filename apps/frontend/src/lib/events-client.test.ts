import { beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '@/lib/api';
import type { EventInput } from '@/types/events';

import {
  createEvent,
  deleteEvent,
  eventImageUrl,
  eventInterestRefusal,
  eventPublicationRefusal,
  eventRefusalMessage,
  eventReviewReasonText,
  fetchEventImage,
  getEditableEvent,
  getEventFicha,
  getEventsMonth,
  getFeaturedEvent,
  jujuyDateParts,
  jujuyInstant,
  listEvents,
  markEventInterest,
  saveEvent,
  unmarkEventInterest,
  unsaveEvent,
  updateEvent,
} from './events-client';

vi.mock('@/lib/api', () => ({
  api: { delete: vi.fn(), get: vi.fn(), patch: vi.fn(), post: vi.fn(), put: vi.fn() },
}));

const input: EventInput = {
  title: 'Taller de Git',
  description: 'Un taller práctico para aprender ramas y merges.',
  category: 'WORKSHOP',
  facultyId: 'faculty-1',
  audience: 'UNIVERSITY',
  modality: 'IN_PERSON',
  place: 'Aula 15',
  dates: [{ startsAt: '2026-12-05T17:30:00-03:00' }],
  confirmed: true,
};

describe('jujuyInstant', () => {
  it('writes a Jujuy day and time with the -03:00 offset the API requires', () => {
    expect(jujuyInstant('2026-12-05', '17:30')).toBe('2026-12-05T17:30:00-03:00');
  });
});

describe('createEvent', () => {
  beforeEach(() => {
    vi.mocked(api.post).mockReset();
  });

  it('sends the evento as JSON in `payload` and the flyers as `images`, in order', async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: { event: { id: 'event-1' }, outcome: 'PUBLISHED', reason: null },
    });
    const cover = new File(['a'], 'portada.png', { type: 'image/png' });
    const second = new File(['b'], 'segunda.webp', { type: 'image/webp' });

    await expect(createEvent(input, [cover, second])).resolves.toEqual({
      event: { id: 'event-1' },
      outcome: 'PUBLISHED',
      reason: null,
    });

    const [path, body, config] = vi.mocked(api.post).mock.calls[0];
    expect(path).toBe('/events');
    expect(config).toEqual({ headers: { 'Content-Type': 'multipart/form-data' } });
    const form = body as FormData;
    expect(JSON.parse(form.get('payload') as string)).toEqual(input);
    expect(form.getAll('images')).toEqual([cover, second]);
    expect([...form.keys()].sort()).toEqual(['images', 'images', 'payload']);
  });

  it('sends no `images` part without flyers', async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: { event: { id: 'event-1' }, outcome: 'PUBLISHED', reason: null },
    });

    await createEvent(input, []);

    const form = vi.mocked(api.post).mock.calls[0][1] as FormData;
    expect(form.getAll('images')).toEqual([]);
    expect(JSON.parse(form.get('payload') as string)).toEqual(input);
  });
});

describe('jujuyDateParts', () => {
  it('reads a stored instant as the Jujuy day and time the form holds', () => {
    expect(jujuyDateParts('2026-12-05T20:30:00.000Z')).toEqual({
      date: '2026-12-05',
      time: '17:30',
    });
    expect(jujuyDateParts('2026-12-06T01:15:00.000Z')).toEqual({
      date: '2026-12-05',
      time: '22:15',
    });
  });
});

describe('getEditableEvent', () => {
  it('reads the author’s evento from `GET /events/:id/edit`', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { id: 'event-1', title: 'Taller de Git' } });

    await expect(getEditableEvent('event-1')).resolves.toEqual({
      id: 'event-1',
      title: 'Taller de Git',
    });
    expect(api.get).toHaveBeenCalledWith('/events/event-1/edit');
  });
});

describe('updateEvent', () => {
  beforeEach(() => {
    vi.mocked(api.patch).mockReset();
    vi.mocked(api.patch).mockResolvedValue({
      data: { event: { id: 'event-1' }, outcome: 'UPDATED', reason: null },
    });
  });

  const sent = () => {
    const [path, body, config] = vi.mocked(api.patch).mock.calls[0];
    const form = body as FormData;
    return {
      path,
      config,
      payload: JSON.parse(form.get('payload') as string) as unknown,
      images: form.getAll('images'),
    };
  };

  it('sends the edit to `PATCH /events/:id` and keeps the flyers when given none', async () => {
    await expect(updateEvent('event-1', input)).resolves.toEqual({
      event: { id: 'event-1' },
      outcome: 'UPDATED',
      reason: null,
    });

    expect(sent()).toEqual({
      path: '/events/event-1',
      config: { headers: { 'Content-Type': 'multipart/form-data' } },
      payload: input,
      images: [],
    });
  });

  it('replaces the flyers with the ones given, in order', async () => {
    const cover = new File(['a'], 'portada.png', { type: 'image/png' });
    const second = new File(['b'], 'segunda.webp', { type: 'image/webp' });

    await updateEvent('event-1', input, [cover, second]);

    expect(sent()).toMatchObject({ payload: input, images: [cover, second] });
  });

  it('removes every flyer with `removeImages` when given an empty set', async () => {
    await updateEvent('event-1', input, []);

    expect(sent()).toMatchObject({ payload: { ...input, removeImages: true }, images: [] });
  });
});

describe('listEvents', () => {
  beforeEach(() => {
    vi.mocked(api.get).mockReset();
    vi.mocked(api.get).mockResolvedValue({ data: { items: [], nextCursor: null } });
  });

  it('reads `GET /events` with the query as given, repeated parameters included', async () => {
    await expect(
      listEvents(new URLSearchParams('when=week&category=TALK&category=WORKSHOP&cursor=c1')),
    ).resolves.toEqual({ items: [], nextCursor: null });

    expect(vi.mocked(api.get).mock.calls).toEqual([
      ['/events?when=week&category=TALK&category=WORKSHOP&cursor=c1'],
    ]);
  });

  it('reads `GET /events` without a query string when there is nothing to send', async () => {
    await listEvents(new URLSearchParams());

    expect(vi.mocked(api.get).mock.calls).toEqual([['/events']]);
  });

  it('reads the listing without the device facultad when the API refuses it', async () => {
    vi.mocked(api.get).mockRejectedValueOnce({ isAxiosError: true, response: { status: 400 } });

    await expect(listEvents(new URLSearchParams('when=week&faculty=XX'))).resolves.toEqual({
      items: [],
      nextCursor: null,
    });
    expect(vi.mocked(api.get).mock.calls).toEqual([
      ['/events?when=week&faculty=XX'],
      ['/events?when=week'],
    ]);
  });

  it('does not retry a refusal when no facultad was sent', async () => {
    const refusal = { isAxiosError: true, response: { status: 400 } };
    vi.mocked(api.get).mockRejectedValueOnce(refusal);

    await expect(listEvents(new URLSearchParams('when=week'))).rejects.toBe(refusal);
    expect(vi.mocked(api.get).mock.calls).toEqual([['/events?when=week']]);
  });
});

describe('getEventsMonth', () => {
  const month = { month: '2026-11', days: [], truncated: false };

  beforeEach(() => {
    vi.mocked(api.get).mockReset();
    vi.mocked(api.get).mockResolvedValue({ data: month });
  });

  it('reads `GET /events/month` with the query as given, repeated parameters included', async () => {
    await expect(
      getEventsMonth(new URLSearchParams('month=2026-11&category=TALK&category=WORKSHOP')),
    ).resolves.toEqual(month);

    expect(vi.mocked(api.get).mock.calls).toEqual([
      ['/events/month?month=2026-11&category=TALK&category=WORKSHOP'],
    ]);
  });

  it('reads the month without the device facultad when the API refuses it', async () => {
    vi.mocked(api.get).mockRejectedValueOnce({ isAxiosError: true, response: { status: 400 } });

    await expect(getEventsMonth(new URLSearchParams('month=2026-11&faculty=XX'))).resolves.toEqual(
      month,
    );
    expect(vi.mocked(api.get).mock.calls).toEqual([
      ['/events/month?month=2026-11&faculty=XX'],
      ['/events/month?month=2026-11'],
    ]);
  });

  it('does not retry a refusal when no facultad was sent', async () => {
    const refusal = { isAxiosError: true, response: { status: 400 } };
    vi.mocked(api.get).mockRejectedValueOnce(refusal);

    await expect(getEventsMonth(new URLSearchParams('month=2026-11'))).rejects.toBe(refusal);
    expect(vi.mocked(api.get).mock.calls).toEqual([['/events/month?month=2026-11']]);
  });
});

describe('getFeaturedEvent', () => {
  beforeEach(() => {
    vi.mocked(api.get).mockReset();
  });

  it('reads the Destacado from `GET /events/featured` with the device facultad', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { featured: { eventId: 'event-1' } } });

    await expect(getFeaturedEvent('FI')).resolves.toEqual({ eventId: 'event-1' });
    expect(vi.mocked(api.get).mock.calls).toEqual([
      ['/events/featured', { params: { faculty: 'FI' } }],
    ]);
  });

  it('sends no facultad without one and answers `null` when there is no Destacado', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { featured: null } });

    await expect(getFeaturedEvent()).resolves.toBeNull();
    expect(vi.mocked(api.get).mock.calls).toEqual([['/events/featured', { params: {} }]]);
  });

  it('reads the Destacado without the device facultad when the API refuses it', async () => {
    vi.mocked(api.get)
      .mockRejectedValueOnce({ isAxiosError: true, response: { status: 400 } })
      .mockResolvedValueOnce({ data: { featured: null } });

    await expect(getFeaturedEvent('XX')).resolves.toBeNull();
    expect(vi.mocked(api.get).mock.calls).toEqual([
      ['/events/featured', { params: { faculty: 'XX' } }],
      ['/events/featured', { params: {} }],
    ]);
  });
});

describe('deleteEvent', () => {
  it('deletes through `DELETE /events/:id`', async () => {
    vi.mocked(api.delete).mockResolvedValue({ status: 204 });

    await deleteEvent('event-1');

    expect(api.delete).toHaveBeenCalledWith('/events/event-1');
  });
});

describe('getEventFicha', () => {
  beforeEach(() => {
    vi.mocked(api.get).mockReset();
    vi.mocked(api.get).mockResolvedValue({ data: { id: 'event-1', title: 'Taller de Git' } });
  });

  it('reads `GET /events/:id` without a fecha', async () => {
    await expect(getEventFicha('event-1')).resolves.toEqual({
      id: 'event-1',
      title: 'Taller de Git',
    });
    expect(vi.mocked(api.get).mock.calls).toEqual([['/events/event-1']]);
  });

  it('forwards the selected fecha as `date`, as given', async () => {
    await getEventFicha('event-1', 'date-2');

    expect(vi.mocked(api.get).mock.calls).toEqual([['/events/event-1?date=date-2']]);
  });

  it('keeps a malformed id inside its path segment', async () => {
    await getEventFicha('a/b?c', 'x y');

    expect(vi.mocked(api.get).mock.calls).toEqual([['/events/a%2Fb%3Fc?date=x+y']]);
  });
});

describe('Me interesa and Guardar', () => {
  beforeEach(() => {
    vi.mocked(api.put).mockReset();
    vi.mocked(api.delete).mockReset();
  });

  it('marks through `PUT /events/:id/interest` and answers the new count', async () => {
    vi.mocked(api.put).mockResolvedValue({ data: { interested: true, interestCount: 5 } });

    await expect(markEventInterest('event-1')).resolves.toEqual({
      interested: true,
      interestCount: 5,
    });
    expect(vi.mocked(api.put).mock.calls).toEqual([['/events/event-1/interest']]);
  });

  it('unmarks through `DELETE /events/:id/interest`', async () => {
    vi.mocked(api.delete).mockResolvedValue({ data: { interested: false, interestCount: 4 } });

    await expect(unmarkEventInterest('event-1')).resolves.toEqual({
      interested: false,
      interestCount: 4,
    });
    expect(vi.mocked(api.delete).mock.calls).toEqual([['/events/event-1/interest']]);
  });

  it('saves through `PUT /events/:id/save`', async () => {
    vi.mocked(api.put).mockResolvedValue({ data: { saved: true } });

    await expect(saveEvent('event-1')).resolves.toEqual({ saved: true });
    expect(vi.mocked(api.put).mock.calls).toEqual([['/events/event-1/save']]);
  });

  it('unsaves through `DELETE /events/:id/save`', async () => {
    vi.mocked(api.delete).mockResolvedValue({ data: { saved: false } });

    await expect(unsaveEvent('event-1')).resolves.toEqual({ saved: false });
    expect(vi.mocked(api.delete).mock.calls).toEqual([['/events/event-1/save']]);
  });
});

describe('existing flyers', () => {
  const path = '/uploads/events/event-1/0.webp';

  it('resolves a stored path against the API server', () => {
    expect(eventImageUrl(path)).toBe('http://localhost:3001/uploads/events/event-1/0.webp');
  });

  it('downloads a stored flyer as a file it can send again', async () => {
    const blob = new Blob([new Uint8Array(8)], { type: 'image/webp' });
    vi.mocked(api.get).mockResolvedValue({ data: blob });

    const file = await fetchEventImage(path);

    expect(api.get).toHaveBeenCalledWith('http://localhost:3001/uploads/events/event-1/0.webp', {
      responseType: 'blob',
    });
    expect(file).toBeInstanceOf(File);
    expect([file.name, file.type, file.size]).toEqual(['0.webp', 'image/webp', 8]);
  });
});

describe('eventPublicationRefusal', () => {
  it('points a duplicate to the evento already published', () => {
    expect(
      eventPublicationRefusal({
        response: {
          status: 409,
          data: {
            code: 'DUPLICATE_EVENT',
            eventId: 'event-old',
            message: 'Ya publicaste este evento para esa fecha',
          },
        },
      }),
    ).toEqual({
      message: 'Ya publicaste este evento para esa fecha.',
      existingId: 'event-old',
    });
  });

  it('says when the account can publish again, on the Jujuy clock', () => {
    expect(
      eventPublicationRefusal({
        response: {
          status: 429,
          data: { code: 'EVENT_LIMIT', retryAt: '2026-12-01T20:30:00.000Z' },
        },
      }),
    ).toEqual({
      message:
        'Llegaste al límite de 5 eventos por día. Podés volver a publicar desde el 01/12 a las 17:30.',
    });
  });

  it('falls back to tomorrow when the limit has no retry time', () => {
    expect(
      eventPublicationRefusal({ response: { status: 429, data: { code: 'EVENT_LIMIT' } } }),
    ).toEqual({
      message: 'Llegaste al límite de 5 eventos por día. Probá de nuevo mañana.',
    });
  });

  it('leaves every other error to the generic message', () => {
    expect(
      eventPublicationRefusal({
        response: { status: 400, data: { message: ['title: muy corto'] } },
      }),
    ).toBeNull();
    expect(eventPublicationRefusal(new Error('network'))).toBeNull();
  });
});

describe('eventRefusalMessage', () => {
  const refused = (message: unknown) => ({ response: { status: 400, data: { message } } });

  it('drops the leading field name of every message the server sent', () => {
    expect(
      eventRefusalMessage(
        refused([
          'dates.0.startsAt: la fecha 1 tiene que empezar en el futuro',
          'priceNote: un evento gratis no lleva precio',
        ]),
      ),
    ).toBe('la fecha 1 tiene que empezar en el futuro, un evento gratis no lleva precio');
    expect(
      eventRefusalMessage(
        refused('capacity: el cupo tiene que ser un número entero de 1 a 2147483647'),
      ),
    ).toBe('el cupo tiene que ser un número entero de 1 a 2147483647');
  });

  it('keeps a message without a field name as it is', () => {
    expect(eventRefusalMessage(refused('Este evento fue retirado: no se puede editar.'))).toBe(
      'Este evento fue retirado: no se puede editar.',
    );
  });

  it('falls back to the generic message without a server message', () => {
    expect(eventRefusalMessage(refused(undefined))).toBe('Ocurrió un error inesperado');
    expect(eventRefusalMessage(new Error('network'))).toBe('Ocurrió un error inesperado');
  });
});

describe('eventReviewReasonText', () => {
  it('words a revisión previa code and a resubmission for the author', () => {
    expect(eventReviewReasonText('URL_SHORTENER')).toMatch(/link acortado/);
    expect(eventReviewReasonText('RESUBMITTED')).toBe(
      'Lo reenviaste: moderación lo revisa de nuevo antes de publicarlo.',
    );
  });

  it('has no text for an unknown code or none', () => {
    expect(eventReviewReasonText('SOMETHING_ELSE')).toBeNull();
    expect(eventReviewReasonText(null)).toBeNull();
  });
});

describe('eventInterestRefusal', () => {
  it('reads the message of a 403, such as a silenced account', () => {
    expect(
      eventInterestRefusal({
        response: {
          status: 403,
          data: { code: 'ACCOUNT_MUTED', message: 'Estás silenciado hasta el 3/12/2026' },
        },
      }),
    ).toBe('Estás silenciado hasta el 3/12/2026');
  });

  it('leaves a 403 without a message and every other error to the generic message', () => {
    expect(eventInterestRefusal({ response: { status: 403, data: {} } })).toBeNull();
    expect(eventInterestRefusal({ response: { status: 403, data: { message: '  ' } } })).toBeNull();
    expect(
      eventInterestRefusal({ response: { status: 500, data: { message: 'Internal' } } }),
    ).toBeNull();
    expect(eventInterestRefusal(new Error('network'))).toBeNull();
  });
});
