'use client';

import { CalendarDays, ChevronDown, List, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useId, useState } from 'react';

import { Button, EmptyState, ErrorState, LoadingState } from '@/components/ui/shadcn';
import { cn } from '@/components/ui/shadcn/utils';
import { loginHrefForReturnPath } from '@/lib/auth-return-path';
import { getFeaturedEvent, listEvents } from '@/lib/events-client';
import { useAuthStore } from '@/stores/authStore';
import { useUbicacionStore } from '@/stores/ubicacionStore';
import {
  EVENT_CATEGORIES,
  EVENT_LISTING_TIME,
  type EventCategory,
  type EventEntry,
  type EventListingTime,
} from '@/types/events';

import { EventCard } from './EventCard';
import { eventCategoryStyles } from './event-labels';
import { FeaturedEvent } from './FeaturedEvent';
import {
  hasListingFilters,
  type ListingFilters,
  listingHref,
  listingSearch,
  NO_LISTING_FILTERS,
  readListingFilters,
} from './listing-filters';

/** The device «¿Qué estudiás?» choice reaches the API only for a UNJu facultad. */
const UNJU_SHORT_NAME = 'UNJU';

const timeLabels: Record<EventListingTime, string> = {
  morning: 'Mañana',
  afternoon: 'Tarde',
  night: 'Noche',
};

const pildora = (active: boolean) =>
  cn(
    'inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-full border-[1.5px] border-foreground px-3.5 font-sans text-[0.8125rem] font-extrabold outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
    active ? 'bg-foreground text-background' : 'bg-card text-foreground hover:bg-secondary',
  );

const tab = (active: boolean) =>
  cn(
    'inline-flex min-h-11 items-center gap-1.5 border-b-[2.5px] px-0.5 font-sans text-[0.8125rem] font-extrabold outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring',
    active
      ? 'border-primary text-primary'
      : 'border-transparent text-muted-foreground hover:text-foreground',
  );

/** A page of the listing as loaded for one viewer and one set of filters (`key`). */
type ListingState =
  | { key: string; status: 'error' }
  | {
      key: string;
      status: 'ready';
      items: EventEntry[];
      nextCursor: string | null;
      loadingMore: boolean;
      moreFailed: boolean;
    };

type Menu = 'tipo' | 'horario';

function Header() {
  return (
    <header>
      <p className="font-mono text-[0.68rem] font-extrabold uppercase tracking-[0.14em] text-primary">
        Eventos · UNJu
      </p>
      <h1 className="mt-3 font-sans text-5xl font-extrabold leading-[0.92] tracking-[-0.058em] text-foreground sm:text-[4.25rem]">
        Lo que pasa
        <br />
        en la <span className="text-primary">facu</span>
        <span className="text-[#FA6304]">.</span>
      </h1>
      <p className="mt-3.5 max-w-[540px] font-sans text-base font-medium leading-normal text-secondary-foreground sm:text-[1.03rem]">
        Charlas, talleres, competencias, fechas de la facultad y lo que organizan los centros de
        estudiantes.
      </p>
      <div className="mt-4 flex flex-wrap gap-2.5">
        <Button asChild>
          <Link href="/eventos/nuevo">
            <Plus aria-hidden="true" className="size-4" />
            Crear evento
          </Link>
        </Button>
      </div>
    </header>
  );
}

function SignInForList({ interested, returnPath }: { interested: boolean; returnPath: string }) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="grid justify-items-center gap-3 rounded-xl border-[1.5px] border-border bg-card px-6 py-8 text-center"
    >
      <h2 className="font-sans text-xl font-bold text-card-foreground" id={headingId}>
        {interested
          ? 'Iniciá sesión para ver los eventos que te interesan'
          : 'Iniciá sesión para ver tus guardados'}
      </h2>
      <p className="font-sans text-sm text-muted-foreground">
        Son de tu cuenta. Después de iniciar sesión volvés a este listado.
      </p>
      <Button asChild>
        <Link href={loginHrefForReturnPath(returnPath)}>Iniciar sesión</Link>
      </Button>
    </section>
  );
}

/**
 * `/eventos` (openspec events/discovery «Eventos listing», «Listing filters»
 * and «Destacado»), from the canvas `p_listado()`. The filters live in the URL
 * under the API's own names; the viewer's facultad is the signed-in student's
 * carreras, or the «¿Qué estudiás?» choice of a signed-out visitor, sent as
 * `faculty`. Guardados and «Me interesan» send a signed-out visitor to sign in
 * and back with them applied.
 */
export function EventsListing() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const authLoading = useAuthStore((state) => state.isLoading);
  const loadUbicacion = useUbicacionStore((store) => store.load);
  const ubicacion = useUbicacionStore((store) => store.ubicacion);
  const myCareers = useUbicacionStore((store) => store.myCareers);
  const ubicacionReady = useUbicacionStore((store) => store.ready);
  const [listing, setListing] = useState<ListingState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [featured, setFeatured] = useState<EventEntry | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const tipoMenuId = useId();
  const horarioMenuId = useId();

  useEffect(() => {
    if (!authLoading) void loadUbicacion(Boolean(user));
  }, [authLoading, loadUbicacion, user]);

  const signedIn = Boolean(user);
  const viewerId = user?.id ?? '';
  const viewerReady = !authLoading && ubicacionReady;
  const deviceFaculty =
    !signedIn && ubicacion?.universityShortName.toUpperCase() === UNJU_SHORT_NAME
      ? ubicacion.facultyShortName
      : undefined;
  const hasFaculty = signedIn ? myCareers.length > 0 : deviceFaculty !== undefined;

  const urlFilters = readListingFilters(searchParams);
  const filters: ListingFilters = { ...urlFilters, mine: urlFilters.mine && hasFaculty };
  const needsSession = !signedIn && (filters.saved || filters.interested);
  const request = listingSearch(filters);
  if (deviceFaculty) request.set('faculty', deviceFaculty);
  const requestSearch = request.toString();
  const listingKey = `${viewerId}?${requestSearch}`;

  useEffect(() => {
    if (!viewerReady || needsSession) return;
    let active = true;
    listEvents(new URLSearchParams(requestSearch))
      .then((page) => {
        if (active) {
          setListing({
            key: listingKey,
            status: 'ready',
            ...page,
            loadingMore: false,
            moreFailed: false,
          });
        }
      })
      .catch(() => {
        if (active) setListing({ key: listingKey, status: 'error' });
      });
    return () => {
      active = false;
    };
  }, [attempt, listingKey, needsSession, requestSearch, viewerReady]);

  useEffect(() => {
    if (!viewerReady) return;
    let active = true;
    getFeaturedEvent(deviceFaculty)
      .then((entry) => {
        if (active) setFeatured(entry);
      })
      .catch(() => {
        if (active) setFeatured(null);
      });
    return () => {
      active = false;
    };
  }, [deviceFaculty, viewerId, viewerReady]);

  const current = listing?.key === listingKey ? listing : null;

  const apply = (next: ListingFilters) => router.replace(listingHref(next), { scroll: false });
  /** Guardados and «Me interesan» need a session: a signed-out visitor signs in first. */
  const applyNeedingSession = (next: ListingFilters) => {
    if (signedIn) apply(next);
    else router.push(loginHrefForReturnPath(listingHref(next)));
  };
  const toggleCategory = (category: EventCategory) =>
    apply({
      ...filters,
      categories: filters.categories.includes(category)
        ? filters.categories.filter((chosen) => chosen !== category)
        : [...filters.categories, category],
    });

  const loadMore = async () => {
    if (current?.status !== 'ready' || !current.nextCursor || current.loadingMore) return;
    const { key, nextCursor } = current;
    const sameListing = (state: ListingState | null) =>
      state?.key === key && state.status === 'ready' ? state : null;
    setListing({ ...current, loadingMore: true, moreFailed: false });
    const query = new URLSearchParams(requestSearch);
    query.set('cursor', nextCursor);
    try {
      const page = await listEvents(query);
      setListing((state) => {
        const ready = sameListing(state);
        return ready
          ? {
              ...ready,
              items: [...ready.items, ...page.items],
              nextCursor: page.nextCursor,
              loadingMore: false,
            }
          : state;
      });
    } catch {
      setListing((state) => {
        const ready = sameListing(state);
        return ready ? { ...ready, loadingMore: false, moreFailed: true } : state;
      });
    }
  };

  const retry = () => {
    setListing(null);
    setAttempt((count) => count + 1);
  };

  const filtered = hasListingFilters(filters);
  const tipoCount = filters.categories.length;

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-8 sm:px-6 sm:py-10">
      <Header />

      <div className="mt-6 flex flex-wrap items-end justify-between gap-x-6 border-b-[1.5px] border-[#E4DCCB]">
        <div aria-label="Mostrar" className="flex gap-5" role="group">
          <button
            aria-pressed={!filters.interested}
            className={tab(!filters.interested)}
            onClick={() => apply({ ...filters, interested: false })}
            type="button"
          >
            <List aria-hidden="true" className="size-4" strokeWidth={2.2} />
            Todos
          </button>
          <button
            aria-pressed={filters.interested}
            className={tab(filters.interested)}
            onClick={() => applyNeedingSession({ ...filters, interested: true })}
            type="button"
          >
            Me interesan
          </button>
        </div>
        <Link className={tab(false)} href="/eventos/calendario">
          <CalendarDays aria-hidden="true" className="size-4" strokeWidth={2.2} />
          Calendario
        </Link>
      </div>

      <div aria-label="Filtros" className="mt-3.5 flex flex-wrap gap-2" role="group">
        {hasFaculty ? (
          <button
            aria-pressed={filters.mine}
            className={pildora(filters.mine)}
            onClick={() => apply({ ...filters, mine: !filters.mine })}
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
              ? apply({ ...filters, saved: false })
              : applyNeedingSession({ ...filters, saved: true })
          }
          type="button"
        >
          Guardados
        </button>
        <button
          aria-pressed={filters.when === 'week'}
          className={pildora(filters.when === 'week')}
          onClick={() => apply({ ...filters, when: filters.when === 'week' ? null : 'week' })}
          type="button"
        >
          Esta semana
        </button>
        <button
          aria-pressed={filters.when === 'weekend'}
          className={pildora(filters.when === 'weekend')}
          onClick={() => apply({ ...filters, when: filters.when === 'weekend' ? null : 'weekend' })}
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
          onClick={() => apply({ ...filters, free: !filters.free })}
          type="button"
        >
          Gratis
        </button>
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
                onClick={() => apply({ ...filters, time: filters.time === time ? null : time })}
                type="button"
              >
                {timeLabels[time]}
              </button>
            ))}
          </div>
          <p className="mt-2 font-sans text-xs font-semibold text-muted-foreground">
            Por la hora de inicio: mañana antes de las 13, tarde de 13 a 18:59 y noche desde las 19.
          </p>
        </div>
      ) : null}

      <div className="mt-6 grid gap-10">
        {featured ? <FeaturedEvent entry={featured} /> : null}

        {needsSession ? (
          <SignInForList interested={filters.interested} returnPath={listingHref(filters)} />
        ) : !viewerReady || !current ? (
          <LoadingState heading="Cargando eventos" />
        ) : current.status === 'error' ? (
          <ErrorState
            action={
              <Button onClick={retry} variant="outline">
                Reintentar
              </Button>
            }
            description="Revisá tu conexión y probá de nuevo."
            heading="No pudimos cargar los eventos"
          />
        ) : current.items.length === 0 ? (
          filtered ? (
            <EmptyState
              action={
                <Button onClick={() => apply(NO_LISTING_FILTERS)} variant="outline">
                  Limpiar filtros
                </Button>
              }
              description="Probá con menos filtros o en otras fechas."
              heading="No hay eventos con estos filtros"
            />
          ) : (
            <EmptyState
              action={
                <Button asChild>
                  <Link href="/eventos/nuevo">Crear evento</Link>
                </Button>
              }
              description="Cuando alguien publique un evento, lo vas a ver acá."
              heading="Todavía no hay eventos"
            />
          )
        ) : (
          <section aria-label="Próximos eventos" className="grid gap-6">
            <ul
              aria-label="Eventos"
              className="grid grid-cols-[minmax(0,1fr)] gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-4"
            >
              {current.items.map((entry) => (
                <li key={entry.dateId}>
                  <EventCard entry={entry} />
                </li>
              ))}
            </ul>
            {current.moreFailed ? (
              <p className="font-sans text-sm font-bold text-destructive-ink" role="alert">
                No pudimos cargar más eventos.
              </p>
            ) : null}
            {current.nextCursor ? (
              <div className="flex justify-center">
                <Button
                  aria-busy={current.loadingMore}
                  disabled={current.loadingMore}
                  onClick={() => void loadMore()}
                  variant="outline"
                >
                  Cargar más
                </Button>
              </div>
            ) : null}
          </section>
        )}
      </div>
    </div>
  );
}
