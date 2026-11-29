import { api } from '@/lib/api';
import type { EventInput, EventPublication } from '@/types/events';

export const EVENT_TIME_ZONE = 'America/Argentina/Jujuy';
/** Jujuy keeps UTC-3 all year; the API refuses fechas without an explicit zone. */
const JUJUY_OFFSET = '-03:00';
const DAILY_EVENT_LIMIT = 5;

/** A day (`YYYY-MM-DD`) and time (`HH:mm`) on the Jujuy clock, as the API takes it. */
export function jujuyInstant(date: string, time: string) {
  return `${date}T${time}:00${JUJUY_OFFSET}`;
}

/**
 * `POST /events` as multipart: the evento as JSON in `payload` and up to 3
 * `images`, in order; the first is the cover.
 */
export async function createEvent(
  input: EventInput,
  images: readonly File[],
): Promise<EventPublication> {
  const body = new FormData();
  body.append('payload', JSON.stringify(input));
  for (const image of images) body.append('images', image);
  const { data } = await api.post<EventPublication>('/events', body, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

const retryParts = new Intl.DateTimeFormat('es-AR', {
  timeZone: EVENT_TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** «01/12 a las 17:30» on the Jujuy clock, as the API words it. */
function retryLabel(instant: Date) {
  const parts = retryParts.formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    (parts.find((entry) => entry.type === type)?.value ?? '').padStart(2, '0');
  return `${part('day')}/${part('month')} a las ${part('hour')}:${part('minute')}`;
}

type EventErrorShape = {
  response?: {
    status?: number;
    data?: { code?: string; eventId?: string; retryAt?: string };
  };
};

/**
 * The automatic checks that refuse a new evento (openspec events/publishing
 * «Automatic checks before publishing an evento»), as author-facing messages.
 * Anything else is left to the server's own message.
 */
export function eventPublicationRefusal(
  error: unknown,
): { message: string; existingId?: string } | null {
  const response = (error as EventErrorShape | undefined)?.response;
  const data = response?.data;
  if (response?.status === 409 && data?.code === 'DUPLICATE_EVENT' && data.eventId) {
    return { message: 'Ya publicaste este evento para esa fecha.', existingId: data.eventId };
  }
  if (response?.status === 429 && data?.code === 'EVENT_LIMIT') {
    const retryAt = data.retryAt ? new Date(data.retryAt) : null;
    const limit = `Llegaste al límite de ${DAILY_EVENT_LIMIT} eventos por día.`;
    return {
      message:
        retryAt && !Number.isNaN(retryAt.getTime())
          ? `${limit} Podés volver a publicar desde el ${retryLabel(retryAt)}.`
          : `${limit} Probá de nuevo mañana.`,
    };
  }
  return null;
}
