/**
 * Pure rules of eventos (openspec events/publishing and events/discovery). Every
 * time-of-day rule uses the Jujuy clock, so it never depends on the server's zone.
 */

export const EVENT_TIME_ZONE = 'America/Argentina/Jujuy';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
/** A fecha without an end counts as upcoming until this long after its start. */
export const OPEN_FECHA_GRACE_MS = 3 * HOUR_MS;

/** Lowercased, without accents, trimmed and with spaces collapsed: the duplicate check. */
export function normalizeEventTitle(title: string) {
  return title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

export type Fecha = { startsAt: Date; endsAt: Date | null };

/** `coalesce(ends_at, starts_at + 3 hours) > now`. */
export function isUpcomingFecha({ startsAt, endsAt }: Fecha, now: Date) {
  const end = endsAt?.getTime() ?? startsAt.getTime() + OPEN_FECHA_GRACE_MS;
  return end > now.getTime();
}

export type Horario = 'MORNING' | 'AFTERNOON' | 'NIGHT';

/** The start hours of each Horario on the Jujuy clock, `[from, to)`. */
export const HORARIO_HOURS: Readonly<
  Record<Horario, { from: number; to: number }>
> = {
  MORNING: { from: 0, to: 13 },
  AFTERNOON: { from: 13, to: 19 },
  NIGHT: { from: 19, to: 24 },
};

/** Mañana before 13:00, tarde 13:00 to 18:59, noche from 19:00, by start time. */
export function horarioOf(startsAt: Date): Horario {
  const { hour } = jujuyClock(startsAt);
  return (Object.keys(HORARIO_HOURS) as Horario[]).find(
    (horario) => hour < HORARIO_HOURS[horario].to,
  )!;
}

/** A half-open range of instants, `[from, to)`. */
export type InstantRange = { from: Date; to: Date };

/** Esta semana: from the start of today through the end of Sunday. */
export function thisWeekRange(now: Date): InstantRange {
  const today = jujuyDate(now);
  const daysToMonday = 7 - mondayIndex(today);
  return {
    from: startOfJujuyDay(today),
    to: startOfJujuyDay(addDays(today, daysToMonday)),
  };
}

/**
 * Fin de semana: from the coming Saturday 00:00 to the following Monday 00:00.
 * On a Saturday or Sunday it is the current weekend, from the start of today.
 */
export function weekendRange(now: Date): InstantRange {
  const today = jujuyDate(now);
  const weekday = mondayIndex(today);
  return {
    from: startOfJujuyDay(weekday >= 5 ? today : addDays(today, 5 - weekday)),
    to: startOfJujuyDay(addDays(today, 7 - weekday)),
  };
}

/** A month of the Jujuy calendar; `month` runs from 1 to 12. */
export type CalendarMonth = { year: number; month: number };

/** The Jujuy calendar month `now` falls in. */
export function jujuyMonth(now: Date): CalendarMonth {
  const { year, month } = jujuyDate(now);
  return { year, month };
}

/** From the 1st at 00:00 in Jujuy to the 1st of the next month at 00:00. */
export function jujuyMonthRange({ year, month }: CalendarMonth): InstantRange {
  return {
    from: startOfJujuyDay({ year, month, day: 1 }),
    to: startOfJujuyDay(
      month === 12
        ? { year: year + 1, month: 1, day: 1 }
        : { year, month: month + 1, day: 1 },
    ),
  };
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** `YYYY-MM`. */
export function monthKey({ year, month }: CalendarMonth) {
  return `${year}-${pad2(month)}`;
}

/** The Jujuy day an instant falls on, `YYYY-MM-DD`. */
export function jujuyDayKey(instant: Date) {
  const { year, month, day } = jujuyDate(instant);
  return `${monthKey({ year, month })}-${pad2(day)}`;
}

/**
 * Design «Checks and revisión previa»: matched on the URL's hostname, which is
 * the shortener or one of its subdomains.
 */
export const URL_SHORTENER_HOSTS: readonly string[] = [
  'bit.ly',
  'tinyurl.com',
  'cutt.ly',
  'goo.gl',
  't.co',
  'is.gd',
  'ow.ly',
  'rb.gy',
  'shorturl.at',
];

export function usesUrlShortener(url: string) {
  if (!URL.canParse(url)) return false;
  const { hostname } = new URL(url);
  return URL_SHORTENER_HOSTS.some(
    (host) => hostname === host || hostname.endsWith(`.${host}`),
  );
}

/** «18/10 a las 17:30» on the Jujuy clock, for messages to the author. */
export function jujuyDateTimeLabel(instant: Date) {
  const { day, month, hour, minute } = jujuyClock(instant);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(day)}/${pad(month)} a las ${pad(hour)}:${pad(minute)}`;
}

// ─── Jujuy calendar ──────────────────────────────────────────────

type CalendarDate = { year: number; month: number; day: number };

const clockFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: EVENT_TIME_ZONE,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
  hourCycle: 'h23',
});

function jujuyClock(instant: Date) {
  const parts = Object.fromEntries(
    clockFormat
      .formatToParts(instant)
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, Number(part.value)]),
  ) as Record<'year' | 'month' | 'day' | 'hour' | 'minute' | 'second', number>;
  return parts;
}

function jujuyDate(instant: Date): CalendarDate {
  const { year, month, day } = jujuyClock(instant);
  return { year, month, day };
}

/** Monday is 0 and Sunday is 6. */
function mondayIndex({ year, month, day }: CalendarDate) {
  return (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7;
}

function addDays({ year, month, day }: CalendarDate, days: number) {
  const shifted = new Date(Date.UTC(year, month - 1, day) + days * DAY_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

/** The instant of 00:00 in Jujuy on that day. */
function startOfJujuyDay({ year, month, day }: CalendarDate) {
  const wallClock = Date.UTC(year, month - 1, day);
  return new Date(wallClock - offsetAt(new Date(wallClock)));
}

/** How far the Jujuy clock is ahead of UTC at `instant`, in milliseconds. */
function offsetAt(instant: Date) {
  const c = jujuyClock(instant);
  const asUtc = Date.UTC(
    c.year,
    c.month - 1,
    c.day,
    c.hour,
    c.minute,
    c.second,
  );
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}
