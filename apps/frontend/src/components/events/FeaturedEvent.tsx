import Link from 'next/link';
import { useId } from 'react';

import { jujuyEntryLabel } from '@/lib/events-client';
import type { EventEntry } from '@/types/events';

import { EntryCover, EventBackingLabel, fichaHref, InterestCount, TipoPill } from './EventCard';

/**
 * The Destacado above the listing (openspec events/discovery «Destacado»), from
 * the canvas `p_listado()`: the cover beside the title, tipo, fecha, place and
 * the Me interesa count. The API chooses the entry.
 */
export function FeaturedEvent({ entry }: { entry: EventEntry }) {
  const labelId = useId();
  return (
    <section aria-labelledby={labelId}>
      <article className="grid gap-6 rounded-2xl border-[1.5px] border-foreground bg-card p-4 shadow-[6px_6px_0_var(--dp-ink)] md:grid-cols-[minmax(0,360px)_minmax(0,1fr)] md:items-center md:gap-7">
        <EntryCover entry={entry} />
        <div className="md:pr-3">
          <div className="flex flex-wrap gap-2">
            <span
              className="inline-flex items-center rounded-full border-[1.5px] border-foreground bg-[#C8FB10] px-2.5 py-[3px] font-mono text-[0.6875rem] font-extrabold uppercase tracking-[0.08em] text-foreground"
              id={labelId}
            >
              Destacado
            </span>
            <TipoPill category={entry.category} />
          </div>
          <h2 className="mt-3.5 font-sans text-3xl font-extrabold leading-[0.96] tracking-[-0.05em] text-foreground sm:text-[2.75rem]">
            <Link
              className="outline-none transition-colors hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              href={fichaHref(entry)}
            >
              {entry.title}
            </Link>
          </h2>
          <EventBackingLabel backing={entry.backing} />
          <p className="mt-3.5 font-sans text-[0.8125rem] font-bold uppercase leading-[1.7] tracking-[0.06em] text-secondary-foreground">
            <time dateTime={entry.startsAt}>{jujuyEntryLabel(entry.startsAt)}</time>
            <br />
            {entry.modality === 'VIRTUAL' ? 'Virtual' : entry.place}
            {' · '}
            <abbr className="no-underline" title={entry.faculty.name}>
              {entry.faculty.shortName}
            </abbr>
            {entry.isFree ? ' · Gratis' : null}
          </p>
          <InterestCount className="mt-4 text-sm" count={entry.interestCount} />
        </div>
      </article>
    </section>
  );
}
