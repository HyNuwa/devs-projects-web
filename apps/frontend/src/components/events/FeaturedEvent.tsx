import Link from 'next/link';
import { TagChips } from '@/components/tags/PublicationTags';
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
      <article className="relative grid grid-cols-[104px_minmax(0,1fr)] items-start gap-4 overflow-hidden rounded-2xl border-[1.5px] border-foreground bg-card p-3 shadow-pop-lg sm:p-4 md:grid-cols-[minmax(0,360px)_minmax(0,1fr)] md:items-center md:gap-7">
        <div className="relative [&_[role=img]>span]:hidden md:[&_[role=img]>span]:block">
          <EntryCover className="rounded-xl border-[1.5px] md:rounded-2xl" entry={entry} />
          <Link
            aria-label={`Me interesa: ${entry.title}`}
            className="relative ml-auto mt-2 flex size-11 items-center justify-center rounded-full border-[1.5px] border-foreground bg-card outline-none hover:bg-secondary focus-visible:ring-[3px] focus-visible:ring-ring md:absolute md:right-3 md:top-3 md:mt-0"
            href={`${fichaHref(entry)}#event-actions`}
          >
            <Heart aria-hidden="true" className="size-5" />
          </Link>
        </div>
        <div className="min-w-0 md:pr-3">
          <div className="flex flex-wrap gap-2">
            <span
              className="absolute left-3 top-3 z-10 inline-flex items-center rounded-full border-[1.5px] border-foreground bg-lime px-2.5 py-[3px] font-sans text-sm font-extrabold uppercase tracking-[0.08em] text-foreground md:static"
              id={labelId}
            >
              Destacado
            </span>
            <TipoPill category={entry.category} />
          </div>
          <h2 className="mt-2 text-balance font-sans text-lg font-extrabold leading-tight tracking-[-0.03em] text-foreground md:mt-3.5 md:text-[2.75rem] md:leading-[0.96] md:tracking-[-0.05em]">
            <Link
              className="inline-flex min-h-11 items-center outline-none transition-colors hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              href={fichaHref(entry)}
            >
              {entry.title}
            </Link>
          </h2>
          <div className="hidden md:block">
            <EventBackingLabel backing={entry.backing} />
          </div>
          <p className="mt-2 font-sans text-sm font-bold leading-normal text-secondary-foreground md:mt-3.5 md:uppercase md:leading-[1.7] md:tracking-[0.06em]">
            <time dateTime={entry.startsAt}>{jujuyEntryLabel(entry.startsAt)}</time>
            <br />
            {entry.modality === 'VIRTUAL' ? 'Virtual' : entry.place}
            {' · '}
            <abbr className="no-underline" title={entry.faculty.name}>
              {entry.faculty.shortName}
            </abbr>
            {entry.isFree ? ' · Gratis' : null}
          </p>
          <TagChips className="mt-3" href="/eventos" tags={entry.tags} />
          <InterestCount className="mt-2 text-sm md:mt-4" count={entry.interestCount} />
          <Button asChild className="mt-3 hidden md:mt-4 md:inline-flex" variant="outline">
            <Link href={fichaHref(entry)}>Ver evento</Link>
          </Button>
        </div>
      </article>
    </section>
  );
}
