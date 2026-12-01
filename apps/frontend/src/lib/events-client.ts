import { api } from '@/lib/api';
import { getApiError } from '@/lib/apiHelpers';
import { priorReviewReasonText } from '@/lib/publication-outcome';
import type {
  EditableEvent,
  EventEdit,
  EventCreateInput,
  EventEntry,
  EventFicha,
  EventInput,
  EventInterestState,
  EventListingPage,
  EventMonth,
  EventPublication,
  EventSaveState,
  UpcomingEvents,
} from '@/types/events';

export const EVENT_TIME_ZONE = 'America/Argentina/Jujuy';
/** Jujuy keeps UTC-3 all year; the API refuses fechas without an explicit zone. */
const JUJUY_OFFSET = '-03:00';
const DAILY_EVENT_LIMIT = 5;
const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' } };
/** Flyers are served by the API server, outside its `/api/v1` prefix. */
const API_ORIGIN = new URL(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api/v1')
  .origin;

/** A day (`YYYY-MM-DD`) and time (`HH:mm`) on the Jujuy clock, as the API takes it. */
export function jujuyInstant(date: string, time: string) {
  return `${date}T${time}:00${JUJUY_OFFSET}`;
}

const jujuyParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: EVENT_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** A stored instant as the Jujuy day (`YYYY-MM-DD`) and time (`HH:mm`) the form holds. */
export function jujuyDateParts(instant: string) {
  const parts = jujuyParts.formatToParts(new Date(instant));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((entry) => entry.type === type)?.value ?? '';
  return {
    date: `${part('year')}-${part('month')}-${part('day')}`,
    time: `${part('hour')}:${part('minute')}`,
  };
}

const WEEKDAYS = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];
const MONTHS = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];

/** «SÁB 17 OCT · 17:30»: a fecha's start on the Jujuy clock, as the listing shows it. */
export function jujuyEntryLabel(instant: string) {
  const { date, time } = jujuyDateParts(instant);
  const [year, month, day] = date.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return `${WEEKDAYS[weekday]} ${day} ${MONTHS[month - 1]} · ${time}`;
}

/** The evento as JSON in `payload` and the flyers as `images` parts, in order. */
function eventBody(payload: object, images: readonly File[]) {
  const body = new FormData();
  body.append('payload', JSON.stringify(payload));
  for (const image of images) body.append('images', image);
  return body;
}

/**
 * `POST /events` as multipart: the evento as JSON in `payload` and up to 3
 * `images`, in order; the first is the cover.
 */
export async function createEvent(
  input: EventCreateInput,
  images: readonly File[],
): Promise<EventPublication> {
  const { data } = await api.post<EventPublication>('/events', eventBody(input, images), MULTIPART);
  return data;
}

/**
 * `GET /events`: a page of the listing. The query goes as given, so a repeated
 * `category` stays repeated, as the API reads several tipos.
 */
export function listEvents(query: URLSearchParams): Promise<EventListingPage> {
  return readWithDeviceFaculty<EventListingPage>('/events', query);
}

export async function setOrganizerFollow(eventId: string, following: boolean) {
  const path = `/events/${encodeURIComponent(eventId)}/organizer-follow`;
  const { data } = following
    ? await api.put<{ following: boolean }>(path)
    : await api.delete<{ following: boolean }>(path);
  return data;
}

/**
 * `GET /events/month`: the calendar month in `month` (`YYYY-MM`), with the
 * listing filters as given.
 */
export function getEventsMonth(query: URLSearchParams): Promise<EventMonth> {
  return readWithDeviceFaculty<EventMonth>('/events/month', query);
}

/**
 * `GET /discovery/upcoming-events`: the Portada block. `faculty` is the
 * «¿Qué estudiás?» choice of a signed-out visitor, dropped when the API refuses it.
 */
export function getUpcomingEvents(faculty?: string): Promise<UpcomingEvents> {
  const query = new URLSearchParams(faculty ? { faculty } : {});
  return readWithDeviceFaculty<UpcomingEvents>('/discovery/upcoming-events', query);
}

/** Reads `path` with `query`, again without `faculty` when the API refuses it. */
async function readWithDeviceFaculty<T>(path: string, query: URLSearchParams): Promise<T> {
  const read = async (params: URLSearchParams) => {
    const search = params.toString();
    const { data } = await api.get<T>(search ? `${path}?${search}` : path);
    return data;
  };
  try {
    return await read(query);
  } catch (error) {
    if (!query.has('faculty') || !isBadRequest(error)) throw error;
    const withoutFaculty = new URLSearchParams(query);
    withoutFaculty.delete('faculty');
    return read(withoutFaculty);
  }
}

/**
 * The API answers 400 for a device facultad it does not know. The listing then
 * reads as for a visitor without one rather than failing.
 */
function isBadRequest(error: unknown) {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { response?: { status?: number } }).response?.status === 400
  );
}

/**
 * `GET /events/featured`: the Destacado, or `null`. `faculty` is the
 * «¿Qué estudiás?» choice of a signed-out visitor.
 */
export async function getFeaturedEvent(faculty?: string): Promise<EventEntry | null> {
  const read = async (params: { faculty?: string }) => {
    const { data } = await api.get<{ featured: EventEntry | null }>('/events/featured', {
      params,
    });
    return data.featured;
  };
  try {
    return await read(faculty ? { faculty } : {});
  } catch (error) {
    if (!faculty || !isBadRequest(error)) throw error;
    return read({});
  }
}

/** `GET /events/:id/edit`: the author's evento, every fecha and flyer included. */
export async function getEditableEvent(id: string): Promise<EditableEvent> {
  const { data } = await api.get<EditableEvent>(`/events/${encodeURIComponent(id)}/edit`);
  return data;
}

/**
 * `PATCH /events/:id`, which replaces every field. Without `images` the flyers
 * stay; with them they are replaced, in order; an empty set removes them all.
 */
export async function updateEvent(
  id: string,
  input: EventInput,
  images?: readonly File[],
): Promise<EventEdit> {
  const payload = images?.length === 0 ? { ...input, removeImages: true } : input;
  const { data } = await api.patch<EventEdit>(
    `/events/${encodeURIComponent(id)}`,
    eventBody(payload, images ?? []),
    MULTIPART,
  );
  return data;
}

/** `DELETE /events/:id`: the author's soft delete. */
export async function deleteEvent(id: string): Promise<void> {
  await api.delete(`/events/${encodeURIComponent(id)}`);
}

const eventPath = (id: string) => `/events/${encodeURIComponent(id)}`;

/**
 * `GET /events/:id`: the ficha, with `date` (the fecha picked in the listing)
 * forwarded as given; the API falls back to the next upcoming fecha.
 */
export async function getEventFicha(id: string, date?: string | null): Promise<EventFicha> {
  const query = date ? `?${new URLSearchParams({ date })}` : '';
  const { data } = await api.get<EventFicha>(`${eventPath(id)}${query}`);
  return data;
}

/** `PUT /events/:id/interest`: marks Me interesa; idempotent. */
export async function markEventInterest(id: string): Promise<EventInterestState> {
  const { data } = await api.put<EventInterestState>(`${eventPath(id)}/interest`);
  return data;
}

/** `DELETE /events/:id/interest`: unmarks Me interesa; idempotent. */
export async function unmarkEventInterest(id: string): Promise<EventInterestState> {
  const { data } = await api.delete<EventInterestState>(`${eventPath(id)}/interest`);
  return data;
}

/** `PUT /events/:id/save`: adds the evento to Guardados; the count never changes. */
export async function saveEvent(id: string): Promise<EventSaveState> {
  const { data } = await api.put<EventSaveState>(`${eventPath(id)}/save`);
  return data;
}

/** `DELETE /events/:id/save`: removes the evento from Guardados. */
export async function unsaveEvent(id: string): Promise<EventSaveState> {
  const { data } = await api.delete<EventSaveState>(`${eventPath(id)}/save`);
  return data;
}

/** Where a stored flyer path is served. */
export function eventImageUrl(path: string) {
  return new URL(path, API_ORIGIN).toString();
}

/** A stored flyer downloaded again, to send it back in a new set. */
export async function fetchEventImage(path: string): Promise<File> {
  const { data } = await api.get<Blob>(eventImageUrl(path), { responseType: 'blob' });
  const name = path.split('/').at(-1) ?? 'imagen';
  return new File([data], name, { type: data.type });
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

/** The field a server message starts with, as in `dates.0.startsAt: …`. */
const FIELD_PREFIX = /^[\w.]+: /;

/**
 * The server's own refusal of an evento in plain words: every message without
 * the field name it starts with (openspec events/publishing «Publishing an evento»).
 */
export function eventRefusalMessage(error: unknown): string {
  const message = (error as { response?: { data?: { message?: unknown } } } | undefined)?.response
    ?.data?.message;
  const messages = (Array.isArray(message) ? message : [message]).filter(
    (entry): entry is string => typeof entry === 'string' && entry.trim() !== '',
  );
  return messages.length > 0
    ? messages.map((entry) => entry.replace(FIELD_PREFIX, '')).join(', ')
    : getApiError(error);
}

/** Why an evento waits for revisión previa, for its author; `null` for an unknown code. */
export function eventReviewReasonText(reason: string | null | undefined): string | null {
  if (reason === 'RESUBMITTED') {
    return 'Lo reenviaste: moderación lo revisa de nuevo antes de publicarlo.';
  }
  return (reason && (priorReviewReasonText as Partial<Record<string, string>>)[reason]) || null;
}

/**
 * Why the API refused Me interesa with 403 (a silenced or suspended account,
 * or the author's own evento), in its own words; `null` for anything else.
 */
export function eventInterestRefusal(error: unknown): string | null {
  const response = (error as { response?: { status?: number; data?: { message?: unknown } } })
    ?.response;
  const message = response?.data?.message;
  return response?.status === 403 && typeof message === 'string' && message.trim() ? message : null;
}
