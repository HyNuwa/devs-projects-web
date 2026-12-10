'use client';

import Link from 'next/link';
import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button, EmptyState, ErrorState, LoadingState } from '@/components/ui/shadcn';
import { getFeaturedEvent, listEvents } from '@/lib/events-client';
import type { EventEntry } from '@/types/events';

import { EventCard } from './EventCard';
import { monthTitle } from './calendar-month';
import { jujuyDateParts } from '@/lib/events-client';
import { EventFilterBar, EventsHeader, SignInForList } from './EventFilterBar';
import { FeaturedEvent } from './FeaturedEvent';
import { EventMobileDock } from './EventMobileDock';
import { hasListingFilters, listingHref, NO_LISTING_FILTERS } from './listing-filters';
import { useEventFilters } from './use-event-filters';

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

/**
 * `/eventos` (openspec events/discovery «Eventos listing», «Listing filters»
 * and «Destacado»), from the canvas `p_listado()`. The filters live in the URL
 * under the API's own names; the viewer's facultad is the signed-in student's
 * carreras, or the «¿Qué estudiás?» choice of a signed-out visitor, sent as
 * `faculty`. Guardados and «Me interesan» send a signed-out visitor to sign in
 * and back with them applied.
 */
export function EventsListing() {
  const {
    viewerId,
    viewerReady,
    deviceFaculty,
    hasFaculty,
    filters,
    needsSession,
    requestSearch,
    apply,
    applyNeedingSession,
  } = useEventFilters(listingHref);
  const [listing, setListing] = useState<ListingState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [featured, setFeatured] = useState<EventEntry | null>(null);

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
    if (!viewerReady || filters.followed) return;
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
  }, [deviceFaculty, filters.followed, viewerId, viewerReady]);

  const current = listing?.key === listingKey ? listing : null;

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
  const groups = new Map<string, EventEntry[]>();
  if (current?.status === 'ready') {
    for (const entry of current.items) {
      const month = jujuyDateParts(entry.startsAt).date.slice(0, 7);
      const entries = groups.get(month) ?? [];
      entries.push(entry);
      groups.set(month, entries);
    }
  }

  return (
    <div className="page-container pt-8 pb-24 sm:py-10">
      <EventsHeader />

      <EventFilterBar
        filters={filters}
        hasFaculty={hasFaculty}
        onApply={apply}
        onApplyNeedingSession={applyNeedingSession}
        view="list"
      />

      <div className="mt-6 grid gap-10">
        {featured && !filters.followed && !filters.tag ? <FeaturedEvent entry={featured} /> : null}

        {needsSession ? (
          <SignInForList
            followed={filters.followed}
            interested={filters.interested}
            returnPath={listingHref(filters)}
            view="list"
          />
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
              className="grid grid-cols-[minmax(0,1fr)] gap-x-5 sm:grid-cols-2 sm:gap-y-7 lg:grid-cols-4"
            >
              {[...groups].flatMap(([month, entries]) => [
                <li
                  className="col-span-full mt-4 flex items-baseline justify-between gap-4 border-b border-line pb-3 sm:mt-2 sm:border-0 sm:pb-0"
                  key={month}
                >
                  <h2 className="text-balance text-2xl font-extrabold tracking-[-0.04em] sm:text-3xl">
                    {monthTitle(month)}
                  </h2>
                  <span className="text-sm font-semibold text-muted-foreground">
                    {entries.length} {entries.length === 1 ? 'evento' : 'eventos'}
                  </span>
                </li>,
                ...entries.map((entry) => (
                  <li key={entry.dateId}>
                    <EventCard entry={entry} />
                  </li>
                )),
              ])}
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
      <EventMobileDock mode="list">
        <Button asChild className="rounded-full shadow-pop">
          <Link href="/eventos/nuevo">
            <Plus aria-hidden="true" className="size-4" />
            Crear evento
          </Link>
        </Button>
      </EventMobileDock>
    </div>
  );
}
