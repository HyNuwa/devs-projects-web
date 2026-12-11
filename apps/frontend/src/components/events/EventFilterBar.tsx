'use client';

import { CalendarDays, ChevronDown, List, Plus } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useId, useState } from 'react';
import { TagFilter } from '@/components/tags/PublicationTags';

import { Button } from '@/components/ui/shadcn';
import { cn } from '@/components/ui/shadcn/utils';
import { loginHrefForReturnPath } from '@/lib/auth-return-path';
import {
  EVENT_CATEGORIES,
  EVENT_LISTING_TIME,
  type EventCategory,
  type EventListingTime,
} from '@/types/events';

import { eventCategoryStyles } from './event-labels';
import { calendarHref, type ListingFilters, listingHref } from './listing-filters';

/** Which eventos view a filter bar sits on: `/eventos` or `/eventos/calendario`. */
export type EventsView = 'list' | 'calendar';

const timeLabels: Record<EventListingTime, string> = {
  morning: 'Mañana',
  afternoon: 'Tarde',
  night: 'Noche',
};

const pildora = (active: boolean) =>
  cn(
    'inline-flex min-h-11 shrink-0 touch-manipulation items-center gap-2 whitespace-nowrap rounded-full border-[1.5px] border-foreground px-4 font-sans text-sm font-extrabold outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
    active ? 'bg-foreground text-background' : 'bg-card text-foreground hover:bg-secondary',
  );

const tab = (active: boolean) =>
  cn(
    'inline-flex min-h-11 items-center gap-1.5 border-b-[2.5px] px-0.5 font-sans text-sm font-extrabold outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring',
    active
      ? 'border-primary text-primary'
      : 'border-transparent text-muted-foreground hover:text-foreground',
  );

type Menu = 'tipo' | 'horario';

/** The eventos header of the canvas `cabecera_eventos()`, shared by both views. */
export function EventsHeader() {
  return (
    <header className="grid grid-cols-[minmax(0,1fr)_144px] items-center gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(260px,38%)] sm:items-end sm:gap-8">
      <div>
        <p className="font-sans text-sm font-extrabold uppercase tracking-[0.12em] text-primary">
          Agenda estudiantil
        </p>
        <h1 className="mt-3 text-balance font-sans text-[2.5rem] font-extrabold leading-[0.96] tracking-[-0.05em] sm:text-[4.25rem]">
          <span className="sm:hidden">
            Eventos
            <span aria-hidden="true" className="text-orange">
              .
            </span>
          </span>
          <span className="hidden sm:inline">
            Lo que pasa
            <br />
            en la <span className="text-primary">facu</span>
            <span aria-hidden="true" className="text-orange">
              .
            </span>
          </span>
        </h1>
        <p className="mt-4 hidden max-w-[540px] font-sans text-base font-medium leading-relaxed text-secondary-foreground sm:block">
          Charlas, talleres, competencias, fechas de la facultad y lo que organizan los centros de
          estudiantes.
        </p>
        <div className="mt-5 hidden flex-wrap gap-3 sm:flex">
          <Button asChild>
            <Link href="/eventos/nuevo">
              <Plus aria-hidden="true" className="size-4" />
              Crear evento
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/eventos/organizadores">Mis agrupaciones</Link>
          </Button>
        </div>
      </div>
      <Image
        alt=""
        className="h-auto w-full sm:pb-2"
        height={404}
        priority
        src="/assets/ilustraciones/hero-campus.webp"
        width={820}
      />
    </header>
  );
}

/** Guardados and «Me interesan» opened without a session: sign in and come back. */
export function SignInForList({
  followed,
  interested,
  returnPath,
  view,
}: {
  followed?: boolean;
  interested: boolean;
  returnPath: string;
  view: EventsView;
}) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="grid justify-items-center gap-3 rounded-xl border-[1.5px] border-border bg-card px-6 py-8 text-center"
    >
      <h2 className="font-sans text-xl font-bold text-card-foreground" id={headingId}>
        {followed
          ? 'Iniciá sesión para ver los organizadores que seguís'
          : interested
            ? 'Iniciá sesión para ver los eventos que te interesan'
            : 'Iniciá sesión para ver tus guardados'}
      </h2>
      <p className="font-sans text-sm text-muted-foreground">
        Son de tu cuenta. Después de iniciar sesión volvés{' '}
        {view === 'list' ? 'a este listado' : 'al calendario'}.
      </p>
      <Button asChild>
        <Link href={loginHrefForReturnPath(returnPath)}>Iniciar sesión</Link>
      </Button>
    </section>
  );
}

/**
 * The «Todos» and «Me interesan» tabs, the link to the other view with the
 * same filters, and the «Listing filters» chips with their Tipo and Horario
 * menus (openspec events/discovery), from the canvas `cabecera_eventos()`.
 * `onApplyNeedingSession` takes Guardados and «Me interesan», which need a
 * session.
 */
export function EventFilterBar({
  filters,
  hasFaculty,
  onApply,
  onApplyNeedingSession,
  view,
}: {
  filters: ListingFilters;
  hasFaculty: boolean;
  onApply: (next: ListingFilters) => void;
  onApplyNeedingSession: (next: ListingFilters) => void;
  view: EventsView;
}) {
  const [menu, setMenu] = useState<Menu | null>(null);
  const tipoMenuId = useId();
  const horarioMenuId = useId();

  const toggleCategory = (category: EventCategory) =>
    onApply({
      ...filters,
      categories: filters.categories.includes(category)
        ? filters.categories.filter((chosen) => chosen !== category)
        : [...filters.categories, category],
    });

  const tipoCount = filters.categories.length;

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b-[1.5px] border-line pb-3">
        <nav
          aria-label="Vista de eventos"
          className="grid w-full grid-cols-2 gap-1 rounded-xl border-[1.5px] border-foreground bg-card p-1 sm:w-auto"
        >
          {view === 'list' ? (
            <span
              aria-current="page"
              className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-extrabold text-primary-foreground"
            >
              <List aria-hidden="true" className="size-4" />
              Lista
            </span>
          ) : (
            <Link
              className="flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-extrabold outline-none hover:bg-secondary focus-visible:ring-[3px] focus-visible:ring-ring"
              href={listingHref(filters)}
            >
              <List aria-hidden="true" className="size-4" />
              Lista
            </Link>
          )}
          {view === 'calendar' ? (
            <span
              aria-current="page"
              className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-extrabold text-primary-foreground"
            >
              <CalendarDays aria-hidden="true" className="size-4" />
              Mes
            </span>
          ) : (
            <Link
              aria-label="Calendario"
              className="flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-extrabold outline-none hover:bg-secondary focus-visible:ring-[3px] focus-visible:ring-ring"
              href={calendarHref(filters)}
            >
              <CalendarDays aria-hidden="true" className="size-4" />
              Mes
            </Link>
          )}
        </nav>
      </div>

      <div
        aria-label="Filtros"
        className="mt-3 flex min-w-0 flex-nowrap items-center gap-2 overflow-x-auto pb-2 sm:flex-wrap sm:overflow-visible"
        role="group"
      >
        <div aria-label="Mostrar" className="flex shrink-0 gap-4" role="group">
          <button
            aria-pressed={!filters.interested}
            className={tab(!filters.interested)}
            onClick={() => onApply({ ...filters, interested: false })}
            type="button"
          >
            <List aria-hidden="true" className="size-4" strokeWidth={2.2} />
            Todos
          </button>
          <button
            aria-pressed={filters.interested}
            className={tab(filters.interested)}
            onClick={() => onApplyNeedingSession({ ...filters, interested: true })}
            type="button"
          >
            Me interesan
          </button>
        </div>
        {hasFaculty ? (
          <button
            aria-pressed={filters.mine}
            className={pildora(filters.mine)}
            onClick={() => onApply({ ...filters, mine: !filters.mine })}
            type="button"
          >
            Mi facultad
          </button>
        ) : null}
        <button
          aria-pressed={filters.saved}
          className={pildora(filters.saved)}
          onClick={() =>
            filters.saved
              ? onApply({ ...filters, saved: false })
              : onApplyNeedingSession({ ...filters, saved: true })
          }
          type="button"
        >
          Guardados
        </button>
        <button
          aria-pressed={!!filters.followed}
          className={pildora(!!filters.followed)}
          onClick={() =>
            filters.followed
              ? onApply({ ...filters, followed: false })
              : onApplyNeedingSession({ ...filters, followed: true })
          }
          type="button"
        >
          Organizadores que seguís
        </button>
        <button
          aria-pressed={filters.when === 'week'}
          className={pildora(filters.when === 'week')}
          onClick={() => onApply({ ...filters, when: filters.when === 'week' ? null : 'week' })}
          type="button"
        >
          Esta semana
        </button>
        <button
          aria-pressed={filters.when === 'weekend'}
          className={pildora(filters.when === 'weekend')}
          onClick={() =>
            onApply({ ...filters, when: filters.when === 'weekend' ? null : 'weekend' })
          }
          type="button"
        >
          Fin de semana
        </button>
        <button
          aria-controls={tipoMenuId}
          aria-expanded={menu === 'tipo'}
          className={pildora(tipoCount > 0)}
          onClick={() => setMenu(menu === 'tipo' ? null : 'tipo')}
          type="button"
        >
          {tipoCount > 0 ? `Tipo · ${tipoCount}` : 'Tipo'}
          <ChevronDown aria-hidden="true" className="size-3.5" strokeWidth={2.5} />
        </button>
        <button
          aria-controls={horarioMenuId}
          aria-expanded={menu === 'horario'}
          className={pildora(filters.time !== null)}
          onClick={() => setMenu(menu === 'horario' ? null : 'horario')}
          type="button"
        >
          {filters.time ? `Horario · ${timeLabels[filters.time]}` : 'Horario'}
          <ChevronDown aria-hidden="true" className="size-3.5" strokeWidth={2.5} />
        </button>
        <button
          aria-pressed={filters.free}
          className={pildora(filters.free)}
          onClick={() => onApply({ ...filters, free: !filters.free })}
          type="button"
        >
          Gratis
        </button>
        <TagFilter
          className={cn(pildora(Boolean(filters.tag)), 'max-w-full pr-3')}
          id="events-tag"
          scope="events"
          value={filters.tag ?? ''}
          onChange={(tag) => onApply({ ...filters, tag: tag || undefined })}
        />
        <Link
          className="inline-flex min-h-11 shrink-0 items-center text-sm font-bold text-link underline underline-offset-4 focus-visible:ring-[3px] focus-visible:ring-ring sm:hidden"
          href="/eventos/organizadores"
        >
          Mis agrupaciones
        </Link>
      </div>

      {menu === 'tipo' ? (
        <div
          aria-label="Tipo"
          className="mt-3 flex flex-wrap gap-2 rounded-xl border-[1.5px] border-border bg-card p-3"
          id={tipoMenuId}
          role="group"
        >
          {EVENT_CATEGORIES.map((category) => {
            const chosen = filters.categories.includes(category);
            const { Icon, label } = eventCategoryStyles[category];
            return (
              <button
                aria-pressed={chosen}
                className={pildora(chosen)}
                key={category}
                onClick={() => toggleCategory(category)}
                type="button"
              >
                <Icon aria-hidden="true" className="size-3.5" strokeWidth={2.3} />
                {label}
              </button>
            );
          })}
        </div>
      ) : null}

      {menu === 'horario' ? (
        <div
          className="mt-3 rounded-xl border-[1.5px] border-border bg-card p-3"
          id={horarioMenuId}
        >
          <div aria-label="Horario" className="flex flex-wrap gap-2" role="group">
            {EVENT_LISTING_TIME.map((time) => (
              <button
                aria-pressed={filters.time === time}
                className={pildora(filters.time === time)}
                key={time}
                onClick={() => onApply({ ...filters, time: filters.time === time ? null : time })}
                type="button"
              >
                {timeLabels[time]}
              </button>
            ))}
          </div>
          <p className="mt-2 font-sans text-sm font-semibold text-muted-foreground">
            Por la hora de inicio: mañana antes de las 13, tarde de 13 a 18:59 y noche desde las 19.
          </p>
        </div>
      ) : null}
    </>
  );
}
