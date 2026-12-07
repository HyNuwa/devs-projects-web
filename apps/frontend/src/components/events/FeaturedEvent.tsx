import Link from 'next/link';
import { Heart } from 'lucide-react';
import { Button } from '@/components/ui/shadcn';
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
      <article className="grid overflow-hidden rounded-2xl border-[1.5px] border-foreground bg-card shadow-pop-lg sm:gap-6 sm:p-4 md:grid-cols-[minmax(0,360px)_minmax(0,1fr)] md:items-center md:gap-7">
        <div className="relative">
          <EntryCover
            className="rounded-none border-0 sm:rounded-2xl sm:border-[1.5px]"
            entry={entry}
          />
          <Link
            aria-label={`Me interesa: ${entry.title}`}
            className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-full border-[1.5px] border-foreground bg-card outline-none hover:bg-secondary focus-visible:ring-[3px] focus-visible:ring-ring"
            href={`${fichaHref(entry)}#event-actions`}
          >
            <Heart aria-hidden="true" className="size-5" />
          </Link>
        </div>
        <div className="p-4 sm:p-0 md:pr-3">
          <div className="flex flex-wrap gap-2">
            <span
              className="inline-flex items-center rounded-full border-[1.5px] border-foreground bg-lime px-2.5 py-[3px] font-sans text-sm font-extrabold uppercase tracking-[0.08em] text-foreground"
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
          <p className="mt-3.5 font-sans text-sm font-bold uppercase leading-[1.7] tracking-[0.06em] text-secondary-foreground">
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
          <Button asChild className="mt-4" variant="outline">
            <Link href={fichaHref(entry)}>Ver evento</Link>
          </Button>
        </div>
      </article>
    </section>
  );
}
