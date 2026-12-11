'use client';

import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useId, useState } from 'react';

import { Illustration, SectionEyebrow, focusRing } from '@/components/home/home-ui';
import { cn } from '@/components/ui/shadcn/utils';
import { getUpcomingEvents, listEvents } from '@/lib/events-client';
import type { EventListingPage, UpcomingEvents } from '@/types/events';

import { EventCard } from './EventCard';
import { useEventViewer } from './use-event-filters';

const PORTADA_LIMIT = 3;

/**
 * How many eventos the listing's «Esta semana» page has, counted once per evento.
 * A further page means there are more than the first page shows.
 */
export function weekEventCount(page: EventListingPage) {
  const count = new Set(page.items.map((item) => item.eventId)).size;
  return { count, more: page.nextCursor !== null };
}

/** The concept's lime «Esta semana» card, linking to the listing filtered to the week. */
function ThisWeekCard({ count, more }: { count: number; more: boolean }) {
  return (
    <Link
      className={cn(
        'relative flex aspect-square flex-col overflow-hidden rounded-2xl border-[1.5px] border-foreground bg-pastel-lime p-5 transition-colors hover:bg-[#E8F2B0]',
        focusRing,
      )}
      href="/eventos?when=week"
    >
      <span className="font-sans text-xs font-extrabold uppercase tracking-[0.16em] text-success-ink">
        Esta semana
      </span>
      <span className="mt-2 font-sans text-[3.25rem] font-extrabold leading-none tracking-[-0.05em] text-foreground">
        {count}
        {more ? '+' : ''}{' '}
        <span className="text-xl tracking-[-0.02em]">
          {count === 1 && !more ? 'evento' : 'eventos'}
        </span>
      </span>
      <span className="mt-2 max-w-[190px] font-sans text-[0.84375rem] font-semibold leading-snug text-success-ink">
        Entre hoy y el domingo. Mirá cuáles son.
      </span>
      <Illustration
        className="pointer-events-none absolute -bottom-2 -right-12 h-auto w-[250px]"
        name="heroCampus"
        sizes="250px"
      />
    </Link>
  );
}

/**
 * The Portada block (openspec events/discovery «Portada block»), from the
 * canvas `bloque_portada()`: «Próximamente en la <facultad>», or «Próximos eventos»
 * when no facultad is known, with up to 3 upcoming eventos and «Ver
 * calendario». Nothing is rendered while loading, without eventos or when the
 * API fails.
 */
export function UpcomingEventsBlock() {
  const { viewerId, viewerReady, deviceFaculty } = useEventViewer();
  const [upcoming, setUpcoming] = useState<UpcomingEvents | null>(null);
  const [week, setWeek] = useState<{ count: number; more: boolean } | null>(null);
  const labelId = useId();

  useEffect(() => {
    if (!viewerReady) return;
    let active = true;
    getUpcomingEvents(deviceFaculty)
      .then((result) => {
        if (active) setUpcoming(result);
      })
      .catch(() => {
        if (active) setUpcoming(null);
      });
    return () => {
      active = false;
    };
  }, [viewerId, viewerReady, deviceFaculty]);

  const hasUpcoming = Boolean(upcoming && upcoming.entries.length > 0);
  useEffect(() => {
    if (!viewerReady || !hasUpcoming) return;
    let active = true;
    const query = new URLSearchParams({ when: 'week' });
    if (deviceFaculty) query.set('faculty', deviceFaculty);
    listEvents(query)
      .then((page) => {
        if (active) setWeek(weekEventCount(page));
      })
      .catch(() => {
        if (active) setWeek(null);
      });
    return () => {
      active = false;
    };
  }, [viewerId, viewerReady, deviceFaculty, hasUpcoming]);

  if (!upcoming || upcoming.entries.length === 0) return null;
  const facultad = upcoming.faculty?.shortName;

  const showWeek = week !== null && week.count > 0;

  return (
    <section aria-labelledby={labelId} className="page-container mt-12 lg:mt-[46px]">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <SectionEyebrow className="mb-2.5">Eventos</SectionEyebrow>
          <h2
            className="font-sans text-[1.625rem] font-extrabold leading-tight tracking-[-0.035em] text-foreground sm:text-[1.9375rem]"
            id={labelId}
          >
            {facultad ? `Próximamente en la ${facultad}` : 'Próximos eventos'}
          </h2>
          <p className="mt-1.5 hidden font-sans text-[0.96875rem] font-medium text-muted-foreground sm:block">
            Charlas, talleres y fechas de {facultad ? 'la facultad' : 'la comunidad estudiantil'}.
            Marcá los que te interesan y te avisamos.
          </p>
        </div>
        <Link
          className={cn(
            'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-sm font-sans text-sm font-bold text-link hover:underline',
            focusRing,
          )}
          href="/eventos/calendario"
        >
          Ver calendario
          <ArrowRight aria-hidden="true" className="size-4" strokeWidth={2.2} />
        </Link>
      </div>
      <div
        className={cn(
          '-mx-4 mt-[18px] flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0',
          showWeek ? 'lg:grid-cols-4' : 'lg:grid-cols-3',
        )}
      >
        {showWeek ? (
          <div className="w-[72%] shrink-0 snap-start sm:w-auto">
            <ThisWeekCard count={week.count} more={week.more} />
          </div>
        ) : null}
        {upcoming.entries.slice(0, PORTADA_LIMIT).map((entry) => (
          <EventCard
            className="w-[72%] shrink-0 snap-start sm:w-auto"
            entry={entry}
            key={`${entry.eventId}-${entry.dateId}`}
          />
        ))}
      </div>
    </section>
  );
}
