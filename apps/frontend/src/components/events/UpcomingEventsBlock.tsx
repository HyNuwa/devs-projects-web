'use client';

import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useId, useState } from 'react';

import { getUpcomingEvents } from '@/lib/events-client';
import type { UpcomingEvents } from '@/types/events';

import { EventCard } from './EventCard';
import { useEventViewer } from './use-event-filters';

const PORTADA_LIMIT = 3;

/**
 * The Portada block (openspec events/discovery «Portada block»), from the
 * canvas `bloque_portada()`: «Próximamente en la <facultad>», or «en la UNJu»
 * when no facultad is known, with up to 3 upcoming eventos and «Ver
 * calendario». Nothing is rendered while loading, without eventos or when the
 * API fails.
 */
export function UpcomingEventsBlock() {
  const { viewerId, viewerReady, deviceFaculty } = useEventViewer();
  const [upcoming, setUpcoming] = useState<UpcomingEvents | null>(null);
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

  if (!upcoming || upcoming.entries.length === 0) return null;
  const facultad = upcoming.faculty?.shortName;

  return (
    <section aria-labelledby={labelId} className="border-b border-border">
      <div className="mx-auto max-w-[1180px] px-5 py-14 sm:px-10 lg:py-20">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[0.68rem] font-extrabold uppercase tracking-[0.08em] text-primary">
              Eventos
            </p>
            <h2
              className="mt-3 font-sans text-4xl font-bold leading-[0.94] tracking-[-0.035em] text-foreground"
              id={labelId}
            >
              Próximamente en la {facultad ?? 'UNJu'}
            </h2>
            <p className="mt-3 font-sans text-base leading-relaxed text-secondary-foreground">
              Charlas, talleres y fechas de la {facultad ? 'facultad' : 'universidad'}.
            </p>
          </div>
          <Link
            className="inline-flex min-h-11 items-center gap-2 self-start rounded-sm font-sans text-sm font-bold text-link outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring sm:self-auto"
            href="/eventos/calendario"
          >
            Ver calendario
            <ArrowRight aria-hidden="true" className="size-4" strokeWidth={2.2} />
          </Link>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {upcoming.entries.slice(0, PORTADA_LIMIT).map((entry) => (
            <EventCard entry={entry} key={`${entry.eventId}-${entry.dateId}`} />
          ))}
        </div>
      </div>
    </section>
  );
}
