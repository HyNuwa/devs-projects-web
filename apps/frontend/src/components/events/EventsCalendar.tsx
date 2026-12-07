'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useId, useState } from 'react';

import { Button, ErrorState, LoadingState } from '@/components/ui/shadcn';
import { cn } from '@/components/ui/shadcn/utils';
import { getEventsMonth, jujuyDateParts } from '@/lib/events-client';
import type { EventEntry } from '@/types/events';

import {
  CALENDAR_WEEKDAYS,
  dayLabel,
  jujuyToday,
  longDayLabel,
  monthTitle,
  monthWeeks,
  readMonth,
  shiftMonth,
} from './calendar-month';
import { EntryCover, fichaHref, TipoPill } from './EventCard';
import { EventFilterBar, EventsHeader, SignInForList } from './EventFilterBar';
import { eventCategoryStyles } from './event-labels';
import { calendarHref, hasListingFilters, NO_LISTING_FILTERS } from './listing-filters';
import { useEventFilters } from './use-event-filters';

/** Each day shows up to this many titles; the rest are behind «Ver todo el día». */
const TITLES_PER_DAY = 2;

/** A month as loaded for one viewer, month and set of filters (`key`). */
type MonthState =
  | { key: string; status: 'error' }
  | { key: string; status: 'ready'; days: Map<string, EventEntry[]>; truncated: boolean };

/** Every fecha of a busy day, with its Jujuy start time, as the canvas day panel. */
function DayDialog({ date, entries }: { date: string; entries: EventEntry[] }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button
          aria-label="Ver todo el día"
          className="mt-auto inline-flex min-h-11 min-w-11 items-center justify-center self-start rounded-sm font-sans text-sm font-extrabold leading-tight text-link outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring"
          type="button"
        >
          <span aria-hidden="true" className="sm:hidden">
            +{entries.length - TITLES_PER_DAY}
          </span>
          <span className="hidden sm:inline">Ver todo el día</span>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-foreground/35 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 grid w-[min(28rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] -translate-x-1/2 -translate-y-1/2 gap-3 overflow-y-auto rounded-2xl border-[1.5px] border-foreground bg-card p-5 text-card-foreground shadow-pop-lg outline-none sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="font-sans text-3xl font-extrabold leading-[0.95] tracking-[-0.05em]">
                {longDayLabel(date)}
              </Dialog.Title>
              <Dialog.Description className="mt-2 font-sans text-sm font-extrabold uppercase tracking-[0.06em] text-muted-foreground">
                {entries.length} eventos
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button aria-label="Cerrar" size="icon" variant="ghost">
                <X aria-hidden="true" className="size-5" />
              </Button>
            </Dialog.Close>
          </div>
          <ul>
            {entries.map((entry) => (
              <li
                className="flex gap-3 border-t-[1.5px] border-border py-3.5 first:border-t-0"
                key={entry.dateId}
              >
                <time
                  className="w-12 shrink-0 pt-0.5 font-sans text-sm font-extrabold text-secondary-foreground"
                  dateTime={entry.startsAt}
                >
                  {jujuyDateParts(entry.startsAt).time}
                </time>
                <div className="min-w-0">
                  <Link
                    className="font-sans text-[0.9375rem] font-extrabold leading-tight text-foreground outline-none hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring"
                    href={fichaHref(entry)}
                  >
                    {entry.title}
                  </Link>
                  <div className="mt-1.5">
                    <TipoPill category={entry.category} />
                  </div>
                  <p className="mt-1.5 font-sans text-sm font-bold uppercase tracking-[0.04em] text-muted-foreground">
                    {entry.modality === 'VIRTUAL' ? 'Virtual' : entry.place}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/**
 * One day of the grid: up to 2 titles in their tipo's tint and ink, each
 * linking to its ficha with that fecha. Days before today are dimmed and named
 * «ya pasó»; today is the current date.
 */
function DayCell({
  date,
  entries,
  today,
  selected,
  onSelect,
}: {
  date: string;
  entries: EventEntry[];
  today: string;
  selected: string;
  onSelect: (date: string) => void;
}) {
  const past = date < today;
  const isToday = date === today;
  return (
    <td
      aria-current={isToday ? 'date' : undefined}
      aria-label={`${dayLabel(date)}${past ? ', ya pasó' : isToday ? ', hoy' : ''}`}
      className="h-full p-0 align-top"
    >
      <div
        className={cn(
          'flex h-full min-h-[88px] min-w-0 flex-col gap-1 rounded-xl border-[1.5px] p-0 sm:min-h-[132px] sm:gap-2 sm:p-2',
          entries.length > 0 ? 'border-foreground bg-card' : 'border-line bg-card/55',
          past && 'bg-muted/60',
          date === selected && 'border-2 border-primary bg-card shadow-pop',
        )}
      >
        <div className="flex items-start justify-between">
          <button
            aria-label={`Seleccionar ${dayLabel(date)}`}
            aria-pressed={date === selected}
            className={cn(
              'flex min-h-11 min-w-11 touch-manipulation items-center justify-center rounded-lg font-sans text-sm font-extrabold outline-none hover:bg-secondary focus-visible:ring-[3px] focus-visible:ring-ring sm:-ml-1 sm:-mt-1',
              isToday
                ? 'text-primary'
                : entries.length > 0
                  ? 'text-foreground'
                  : 'text-muted-foreground',
            )}
            onClick={() => onSelect(date)}
            type="button"
          >
            {Number(date.slice(8))}
          </button>
          {entries[0]?.cover ? (
            <div className="hidden size-8 shrink-0 overflow-hidden rounded-md sm:block">
              <EntryCover className="rounded-md border-0" entry={entries[0]} />
            </div>
          ) : null}
        </div>
        {entries.length > 0 ? (
          <>
            <div aria-hidden="true" className="flex flex-wrap justify-center gap-1 px-1 sm:hidden">
              {entries.slice(0, 5).map((entry) => (
                <span
                  className="size-1.5 rounded-full"
                  key={entry.dateId}
                  style={{ backgroundColor: eventCategoryStyles[entry.category].ink }}
                />
              ))}
            </div>
            <ul className="hidden gap-2 sm:grid">
              {entries.slice(0, TITLES_PER_DAY).map((entry) => {
                const { ink } = eventCategoryStyles[entry.category];
                return (
                  <li key={entry.dateId}>
                    <Link
                      className="flex min-h-11 items-start gap-1.5 break-words rounded-md font-sans text-sm font-bold leading-tight text-foreground outline-none hover:text-link focus-visible:ring-[3px] focus-visible:ring-ring"
                      href={fichaHref(entry)}
                    >
                      <span
                        aria-hidden="true"
                        className="mt-1.5 size-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: ink }}
                      />
                      {entry.title}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        ) : null}
        {entries.length > TITLES_PER_DAY ? <DayDialog date={date} entries={entries} /> : null}
      </div>
    </td>
  );
}

function MonthGrid({
  days,
  labelledBy,
  month,
  today,
  selected,
  onSelect,
}: {
  days: Map<string, EventEntry[]>;
  labelledBy: string;
  month: string;
  today: string;
  selected: string;
  onSelect: (date: string) => void;
}) {
  return (
    <table
      aria-labelledby={labelledBy}
      className="w-full table-fixed border-separate border-spacing-1 sm:border-spacing-2"
    >
      <thead>
        <tr>
          {CALENDAR_WEEKDAYS.map((weekday) => (
            <th
              className="pb-1 text-center font-sans text-sm font-extrabold uppercase tracking-[0.08em] text-muted-foreground sm:text-sm"
              key={weekday}
              scope="col"
            >
              {weekday}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {monthWeeks(month).map((week) => (
          <tr className="h-full" key={week.find(Boolean)}>
            {week.map((date, column) =>
              date ? (
                <DayCell
                  date={date}
                  entries={days.get(date) ?? []}
                  key={date}
                  today={today}
                  selected={selected}
                  onSelect={onSelect}
                />
              ) : (
                <td className="h-full p-0" key={`blank-${column}`}>
                  <div
                    aria-hidden="true"
                    className="h-full min-h-[88px] rounded-xl bg-foreground/[0.03] sm:min-h-[132px]"
                  />
                </td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SelectedDay({ date, entries }: { date: string; entries: EventEntry[] }) {
  return (
    <aside
      aria-label="Eventos del día"
      className="self-start rounded-2xl border-[1.5px] border-foreground bg-card p-5 shadow-pop-lg lg:sticky lg:top-24"
    >
      <p className="text-sm font-bold uppercase tracking-wide text-link">Día seleccionado</p>
      <h2 className="mt-2 text-balance text-3xl font-extrabold leading-tight tracking-[-0.04em]">
        {longDayLabel(date)}
      </h2>
      {entries.length ? (
        <ul className="mt-5 divide-y divide-line">
          {entries.map((entry) => (
            <li className="flex gap-3 py-4 first:pt-0" key={entry.dateId}>
              <div className="w-20 shrink-0 [&_[role=img]]:p-2 [&_[role=img]>span]:hidden">
                <EntryCover entry={entry} />
              </div>
              <div className="min-w-0">
                <Link
                  className="inline-flex min-h-11 items-center rounded-sm text-base font-extrabold leading-tight outline-none hover:text-link focus-visible:ring-[3px] focus-visible:ring-ring"
                  href={fichaHref(entry)}
                >
                  {entry.title}
                </Link>
                <div className="mt-2">
                  <TipoPill category={entry.category} />
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  <time dateTime={entry.startsAt}>{jujuyDateParts(entry.startsAt).time}</time> ·{' '}
                  {entry.modality === 'VIRTUAL' ? 'Virtual' : entry.place}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-base text-muted-foreground">No hay eventos para este día.</p>
      )}
    </aside>
  );
}

/**
 * `/eventos/calendario` (openspec events/discovery «Month calendar»), from the
 * canvas `p_mes()`. The month lives in the URL as `month=YYYY-MM`, the API's
 * format; without it the calendar shows the current Jujuy month. The listing
 * filters apply as on `/eventos`, and «Mes anterior» and «Mes siguiente» keep
 * them.
 */
export function EventsCalendar() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const monthParam = readMonth(searchParams.get('month'));
  const today = jujuyToday();
  const month = monthParam ?? today.slice(0, 7);
  const {
    viewerId,
    viewerReady,
    hasFaculty,
    filters,
    needsSession,
    requestSearch,
    apply,
    applyNeedingSession,
  } = useEventFilters((next) => calendarHref(next, monthParam));
  const [loaded, setLoaded] = useState<MonthState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [selection, setSelection] = useState<{ month: string; date: string } | null>(null);
  const selectedDate =
    selection?.month === month ? selection.date : today.startsWith(month) ? today : `${month}-01`;
  const titleId = useId();

  const query = new URLSearchParams([
    ['month', month],
    ...new URLSearchParams(requestSearch),
  ]).toString();
  const monthKey = `${viewerId}?${query}`;

  useEffect(() => {
    if (!viewerReady || needsSession) return;
    let active = true;
    getEventsMonth(new URLSearchParams(query))
      .then(({ days, truncated }) => {
        if (active) {
          setLoaded({
            key: monthKey,
            status: 'ready',
            days: new Map(days.map((day) => [day.date, day.entries])),
            truncated,
          });
        }
      })
      .catch(() => {
        if (active) setLoaded({ key: monthKey, status: 'error' });
      });
    return () => {
      active = false;
    };
  }, [attempt, monthKey, needsSession, query, viewerReady]);

  const current = loaded?.key === monthKey ? loaded : null;
  const goTo = (delta: number) =>
    router.replace(calendarHref(filters, shiftMonth(month, delta)), { scroll: false });
  const retry = () => {
    setLoaded(null);
    setAttempt((count) => count + 1);
  };
  const [monthName, year] = monthTitle(month).split(' ');

  return (
    <div className="page-container py-8 sm:py-10">
      <EventsHeader />

      <EventFilterBar
        filters={filters}
        hasFaculty={hasFaculty}
        onApply={apply}
        onApplyNeedingSession={applyNeedingSession}
        view="calendar"
      />

      <section aria-labelledby={titleId} className="mt-6">
        <div className="mb-3 flex items-end gap-3.5 sm:mb-4">
          <h2
            className="font-sans text-4xl font-extrabold leading-[0.9] tracking-[-0.05em] text-foreground sm:text-[3.25rem]"
            id={titleId}
          >
            <span className="uppercase">{monthName}</span>{' '}
            <span className="font-sans text-sm font-extrabold tracking-[0.08em] text-muted-foreground">
              {year}
            </span>
          </h2>
          <span className="ml-auto flex gap-1.5">
            <Button
              aria-label="Mes anterior"
              onClick={() => goTo(-1)}
              size="icon"
              variant="outline"
            >
              <ChevronLeft aria-hidden="true" className="size-5" />
            </Button>
            <Button
              aria-label="Mes siguiente"
              onClick={() => goTo(1)}
              size="icon"
              variant="outline"
            >
              <ChevronRight aria-hidden="true" className="size-5" />
            </Button>
          </span>
        </div>

        {needsSession ? (
          <SignInForList
            followed={filters.followed}
            interested={filters.interested}
            returnPath={calendarHref(filters, monthParam)}
            view="calendar"
          />
        ) : !viewerReady || !current ? (
          <LoadingState heading="Cargando el calendario" />
        ) : current.status === 'error' ? (
          <ErrorState
            action={
              <Button onClick={retry} variant="outline">
                Reintentar
              </Button>
            }
            description="Revisá tu conexión y probá de nuevo."
            heading="No pudimos cargar el calendario"
          />
        ) : (
          <>
            {current.days.size === 0 ? (
              <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border-[1.5px] border-border bg-card px-4 py-3">
                <p className="font-sans text-sm font-semibold text-muted-foreground">
                  {hasListingFilters(filters)
                    ? 'No hay eventos con estos filtros en este mes.'
                    : 'Todavía no hay eventos en este mes.'}
                </p>
                {hasListingFilters(filters) ? (
                  <Button onClick={() => apply(NO_LISTING_FILTERS)} size="sm" variant="outline">
                    Limpiar filtros
                  </Button>
                ) : null}
              </div>
            ) : null}
            {current.truncated ? (
              <p
                className="mb-3 rounded-xl border-[1.5px] border-border bg-card px-4 py-3 font-sans text-sm font-semibold text-muted-foreground"
                role="status"
              >
                Este mes tiene más fechas de las que se pueden mostrar. Usá los filtros para ver
                menos.
              </p>
            ) : null}
            <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_360px]">
              <MonthGrid
                days={current.days}
                labelledBy={titleId}
                month={month}
                today={today}
                selected={selectedDate}
                onSelect={(date) => setSelection({ month, date })}
              />
              <SelectedDay date={selectedDate} entries={current.days.get(selectedDate) ?? []} />
            </div>
          </>
        )}
      </section>
    </div>
  );
}
