import { jujuyDateParts } from '@/lib/events-client';

/** A calendar month as the API and the URL take it, `YYYY-MM` (backend `MonthEventsQueryDto`). */
const MONTH_PATTERN = /^[1-9]\d{3}-(0[1-9]|1[0-2])$/;

const MONTH_NAMES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
const WEEKDAY_NAMES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/** The column headers, Monday first as in the canvas `p_mes()`. */
export const CALENDAR_WEEKDAYS = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'];

const pad2 = (n: number) => String(n).padStart(2, '0');
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Today on the Jujuy clock, `YYYY-MM-DD`; calendar days are Jujuy days. */
export function jujuyToday(now = new Date()) {
  return jujuyDateParts(now.toISOString()).date;
}

/** The URL month when it is one, or `null`. */
export function readMonth(value: string | null) {
  return value !== null && MONTH_PATTERN.test(value) ? value : null;
}

/** The month `delta` months away from `month`. */
export function shiftMonth(month: string, delta: number) {
  const [year, monthNumber] = month.split('-').map(Number);
  const index = year * 12 + monthNumber - 1 + delta;
  return `${Math.floor(index / 12)}-${pad2((index % 12) + 1)}`;
}

/** «Noviembre 2026». */
export function monthTitle(month: string) {
  const [year, monthNumber] = month.split('-').map(Number);
  return `${capitalize(MONTH_NAMES[monthNumber - 1])} ${year}`;
}

/** «18 de noviembre» for a `YYYY-MM-DD` day. */
export function dayLabel(date: string) {
  const [, monthNumber, day] = date.split('-').map(Number);
  return `${day} de ${MONTH_NAMES[monthNumber - 1]}`;
}

/** «Miércoles 18 de noviembre» for a `YYYY-MM-DD` day. */
export function longDayLabel(date: string) {
  const [year, monthNumber, day] = date.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, monthNumber - 1, day)).getUTCDay();
  return `${capitalize(WEEKDAY_NAMES[weekday])} ${dayLabel(date)}`;
}

/**
 * The weeks of `month`, Monday to Sunday, each day as `YYYY-MM-DD`; the cells
 * before the 1st and after the last day are `null`.
 */
export function monthWeeks(month: string): (string | null)[][] {
  const [year, monthNumber] = month.split('-').map(Number);
  const length = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay() + 6) % 7;
  const cells: (string | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length }, (_, index) => `${month}-${pad2(index + 1)}`),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
}
