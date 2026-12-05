/**
 * Tutoring availability is stored as the notice's free `schedule` text (200 chars).
 * The form composes it from day and time-of-day blocks, «Lun, Mié y Vie · Tarde»,
 * and reads it back the same way. Any other text, including schedules written
 * before the blocks existed, stays whole as the detail, so it displays and edits
 * unchanged.
 */
export const scheduleDays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;
export const scheduleTimes = ['Mañana', 'Tarde', 'Noche'] as const;

export type ScheduleDay = (typeof scheduleDays)[number];
export type ScheduleTime = (typeof scheduleTimes)[number];
export type ScheduleBlocks = { days: ScheduleDay[]; times: ScheduleTime[]; detail: string };

const SEPARATOR = ' · ';

function joinList(values: readonly string[]) {
  return values.length > 1
    ? `${values.slice(0, -1).join(', ')} y ${values[values.length - 1]}`
    : (values[0] ?? '');
}

function readList<T extends string>(segment: string | undefined, allowed: readonly T[]) {
  if (!segment) return null;
  const tokens = segment.split(/, | y /);
  if (!tokens.every((token) => (allowed as readonly string[]).includes(token))) return null;
  return allowed.filter((value) => tokens.includes(value));
}

export function composeSchedule({ days, times, detail }: ScheduleBlocks): string {
  return [
    joinList(scheduleDays.filter((day) => days.includes(day))),
    joinList(scheduleTimes.filter((time) => times.includes(time))),
    detail.trim(),
  ]
    .filter(Boolean)
    .join(SEPARATOR);
}

export function parseSchedule(text: string | null | undefined): ScheduleBlocks {
  const value = text?.trim() ?? '';
  const segments = value ? value.split(SEPARATOR) : [];
  let index = 0;
  const days = readList(segments[index], scheduleDays);
  if (days) index += 1;
  const times = readList(segments[index], scheduleTimes);
  if (times) index += 1;
  const parsed: ScheduleBlocks = {
    days: days ?? [],
    times: times ?? [],
    detail: segments.slice(index).join(SEPARATOR),
  };
  // Only a text the blocks write back identically counts as blocks.
  return composeSchedule(parsed) === value ? parsed : { days: [], times: [], detail: value };
}
