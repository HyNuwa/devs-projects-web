import { beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '@/lib/api';
import type { EventInput } from '@/types/events';

import { createEvent, eventPublicationRefusal, jujuyInstant } from './events-client';

vi.mock('@/lib/api', () => ({ api: { post: vi.fn() } }));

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
