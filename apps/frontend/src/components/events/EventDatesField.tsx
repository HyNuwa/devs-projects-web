'use client';

import { ChevronDown, Plus, X } from 'lucide-react';
import { useState } from 'react';

import { Button, Input } from '@/components/ui/shadcn';
import { cn } from '@/components/ui/shadcn/utils';

import { longDayLabel } from './calendar-month';

/** One fecha as the form holds it: a Jujuy day and its start and optional end time. */
export type EventDateRow = { date: string; startTime: string; endTime: string };

export type EventDateErrors = Partial<Record<keyof EventDateRow, string>>;

export const EMPTY_EVENT_DATE: EventDateRow = { date: '', startTime: '', endTime: '' };

export const MAX_EVENT_DATES = 10;

/** A fecha whose end is earlier than its start ends on the next Jujuy day. */
export const endsNextDay = ({ startTime, endTime }: EventDateRow) =>
  startTime !== '' && endTime !== '' && endTime < startTime;

/** The Jujuy day after `date` (`YYYY-MM-DD`); Jujuy has no daylight saving time. */
export function nextJujuyDay(date: string) {
  const day = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(day.getTime())) return date;
  day.setUTCDate(day.getUTCDate() + 1);
  return day.toISOString().slice(0, 10);
}

/** The day `row` ends on: its own, or the next one for an overnight fecha. */
export const endDayOf = (row: EventDateRow) =>
  endsNextDay(row) ? nextJujuyDay(row.date) : row.date;

const FIELDS = [
  { key: 'date', label: 'Día', type: 'date' },
  { key: 'startTime', label: 'Empieza', type: 'time' },
  { key: 'endTime', label: 'Termina', type: 'time' },
] as const satisfies readonly { key: keyof EventDateRow; label: string; type: string }[];

/** The date is a calendar day, never converted through the browser's local timezone. */
function dateDisplayValue(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return 'Elegí una fecha';
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value)
    return 'Elegí una fecha';
  return `${longDayLabel(value)} de ${value.slice(0, 4)}`;
}

/** One real input owns focus, validation and the native picker beneath its readable face. */
function NativeDateTimeField({
  describedBy,
  displayValue,
  id,
  invalid,
  onBlur,
  onChange,
  type,
  value,
}: {
  describedBy?: string;
  displayValue: string;
  id: string;
  invalid: boolean;
  onBlur?: () => void;
  onChange: (value: string) => void;
  type: 'date' | 'time';
  value: string;
}) {
  const [nativeFallback, setNativeFallback] = useState(false);
  return (
    <div
      className={cn(
        'relative min-w-0 rounded-xl border-[1.5px] border-foreground bg-card focus-within:ring-[3px] focus-within:ring-ring',
        invalid && 'border-destructive',
      )}
    >
      <Input
        aria-describedby={describedBy}
        aria-invalid={invalid}
        className={cn(
          'peer absolute inset-0 z-10 size-full rounded-xl border-0 bg-card px-3 text-sm text-card-foreground opacity-0 focus-visible:opacity-100 focus-visible:ring-0 disabled:opacity-0',
          nativeFallback && 'opacity-100 disabled:opacity-50',
        )}
        id={id}
        onBlur={onBlur}
        onChange={(event) => onChange(event.target.value)}
        onClick={(event) => {
          const input = event.currentTarget;
          input.focus();
          if (typeof input.showPicker !== 'function') {
            setNativeFallback(true);
            return;
          }
          try {
            input.showPicker();
            event.preventDefault();
          } catch {
            setNativeFallback(true);
          }
        }}
        type={type}
        value={value}
      />
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none flex min-h-12 items-center gap-3 px-3 py-3 peer-focus-visible:invisible peer-disabled:opacity-50',
          nativeFallback && 'invisible',
        )}
      >
        <span className="min-w-0 flex-1 text-sm font-bold leading-snug text-card-foreground">
          {displayValue}
        </span>
        <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-link" />
      </div>
    </div>
  );
}

/**
 * The fechas of an evento (openspec events/publishing «What an evento holds»):
 * 1 to 10, each with a day, a start and an optional end on the Jujuy clock. An
 * end earlier than the start is on the next day; `endDayOf` may say otherwise
 * for a row, and the row says when it ends if not the same day. A fecha
 * can be removed while another remains. Errors are announced as they appear,
 * unless `announceErrors` is off.
 */
export function EventDatesField({
  announceErrors = true,
  endDayOf: endDay = endDayOf,
  errors = [],
  onBlur,
  onChange,
  value,
}: {
  /** Whether errors are announced as alerts; off, they stay visible and described. */
  announceErrors?: boolean;
  /** The Jujuy day a row ends on; by default its own, or the next for an overnight one. */
  endDayOf?: (row: EventDateRow) => string;
  errors?: (EventDateErrors | undefined)[];
  onBlur?: () => void;
  onChange: (rows: EventDateRow[]) => void;
  value: EventDateRow[];
}) {
  const update = (index: number, key: keyof EventDateRow, next: string) =>
    onChange(value.map((row, at) => (at === index ? { ...row, [key]: next } : row)));

  return (
    <div className="grid gap-3">
      {value.map((row, index) => {
        const number = index + 1;
        const rowErrors = errors[index] ?? {};
        const messages = FIELDS.flatMap(({ key }) =>
          rowErrors[key] ? [{ key, message: rowErrors[key] }] : [],
        );
        const ends = row.endTime ? endDay(row) : row.date;
        const endHint =
          ends === row.date
            ? null
            : ends === nextJujuyDay(row.date)
              ? 'Termina el día siguiente'
              : `Termina el ${longDayLabel(ends).toLowerCase()}`;
        const hintId = `dates-${index}-endTime-hint`;
        return (
          <fieldset
            aria-labelledby={`dates-${index}-legend`}
            className="min-w-0 rounded-xl border border-line bg-background/40 p-4"
            key={index}
          >
            <div className="mb-2 flex items-center justify-between gap-3">
              <span
                className="font-sans text-sm font-extrabold text-card-foreground"
                id={`dates-${index}-legend`}
              >
                {`Fecha ${number}`}
              </span>
              {value.length > 1 ? (
                <Button
                  aria-label={`Quitar fecha ${number}`}
                  onClick={() => onChange(value.filter((_, at) => at !== index))}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  <X aria-hidden="true" className="size-4" />
                  Quitar
                </Button>
              ) : null}
            </div>
            <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_1fr]">
              {FIELDS.map(({ key, label, type }) => {
                const id = `dates-${index}-${key}`;
                const hint = key === 'endTime' && endHint ? hintId : undefined;
                return (
                  <div className="min-w-0" key={key}>
                    <div className="mb-2 flex items-center justify-between gap-2 font-sans text-sm">
                      <label className="font-extrabold text-card-foreground" htmlFor={id}>
                        {label}
                      </label>
                      {key === 'endTime' ? (
                        <span className="font-bold text-muted-foreground">Opcional</span>
                      ) : null}
                    </div>
                    <NativeDateTimeField
                      describedBy={
                        [rowErrors[key] && `${id}-error`, hint].filter(Boolean).join(' ') ||
                        undefined
                      }
                      displayValue={
                        key === 'date'
                          ? dateDisplayValue(row.date)
                          : row[key] || (key === 'endTime' ? 'Sin hora de fin' : 'Elegí la hora')
                      }
                      id={id}
                      invalid={Boolean(rowErrors[key])}
                      onBlur={onBlur}
                      onChange={(next) => update(index, key, next)}
                      type={type}
                      value={row[key]}
                    />
                  </div>
                );
              })}
            </div>
            {endHint ? (
              <p className="mt-2 font-sans text-sm font-bold text-secondary-foreground" id={hintId}>
                {endHint}
              </p>
            ) : null}
            {messages.map(({ key, message }) => (
              <p
                className="mt-2 font-sans text-sm font-bold text-destructive-ink"
                id={`dates-${index}-${key}-error`}
                key={key}
                role={announceErrors ? 'alert' : undefined}
              >
                {message}
              </p>
            ))}
          </fieldset>
        );
      })}
      {value.length < MAX_EVENT_DATES ? (
        <Button
          className="justify-self-start"
          onClick={() => onChange([...value, EMPTY_EVENT_DATE])}
          type="button"
          variant="outline"
        >
          <Plus aria-hidden="true" className="size-4" />
          Agregar otra fecha
        </Button>
      ) : (
        <p className="font-sans text-sm font-semibold text-muted-foreground">
          Llegaste al máximo de 10 fechas.
        </p>
      )}
    </div>
  );
}
