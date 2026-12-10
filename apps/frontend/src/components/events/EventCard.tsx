import { Heart, MapPin } from 'lucide-react';
import Link from 'next/link';
import { TagChips } from '@/components/tags/PublicationTags';

import { cn } from '@/components/ui/shadcn/utils';
import { eventImageUrl, jujuyEntryLabel } from '@/lib/events-client';
import type { EventEntry } from '@/types/events';

import { EventCover } from './EventCover';
import { eventCategoryStyles } from './event-labels';

const pill =
  'inline-flex items-center gap-[5px] whitespace-nowrap rounded-full border-[1.5px] px-[9px] py-[3px] font-sans text-sm font-extrabold';

/** The ficha of the entry's evento with the entry's fecha selected. */
export function fichaHref(entry: EventEntry) {
  return `/eventos/${encodeURIComponent(entry.eventId)}?date=${encodeURIComponent(entry.dateId)}`;
}

/** The entry's first flyer, or the generated cover, in a square frame. */
export function EntryCover({ className, entry }: { className?: string; entry: EventEntry }) {
  return (
    <div
      className={cn(
        'relative aspect-square overflow-hidden rounded-2xl border-[1.5px] border-foreground bg-[#EFE8DA]',
        className,
      )}
    >
      {entry.cover ? (
        // eslint-disable-next-line @next/next/no-img-element -- a flyer served by the API host
        <img
          alt={`Flyer de ${entry.title}`}
          className="absolute inset-0 size-full object-cover"
          src={eventImageUrl(entry.cover)}
        />
      ) : (
        <EventCover category={entry.category} className="absolute inset-0" title={entry.title} />
      )}
    </div>
  );
}

/** The tipo in its own tint, ink and icon. */
export function TipoPill({ category }: { category: EventEntry['category'] }) {
  const tipo = eventCategoryStyles[category];
  return (
    <span
      className={pill}
      style={{ backgroundColor: tipo.tint, borderColor: tipo.ink, color: tipo.ink }}
    >
      <tipo.Icon aria-hidden="true" className="size-3" strokeWidth={2.3} />
      {tipo.label}
    </span>
  );
}

/** «43 interesados», or nothing while nobody marked it. */
export function InterestCount({ className, count }: { className?: string; count: number }) {
  if (count === 0) return null;
  return (
    <p className={cn('font-sans text-sm font-bold text-secondary-foreground', className)}>
      {count === 1 ? '1 interesado' : `${count} interesados`}
    </p>
  );
}

export function EventBackingLabel({ backing }: Pick<EventEntry, 'backing'>) {
  return (
    <p className="mt-2 font-sans text-sm font-semibold text-muted-foreground">
      {backing ? `✓ ${backing.name} · verificado` : 'Publicado por la comunidad'}
    </p>
  );
}

/**
 * One entry of the eventos listing (openspec events/discovery «Eventos
 * listing»), from the canvas `tarjeta()`: the cover, the title linking to the
 * ficha with that fecha selected, tipo, facultad, fecha, place, the Me
 * interesa count and «Gratis». The title link stretches over the whole card,
 * so the card is one touch target.
 */
export function EventCard({ className, entry }: { className?: string; entry: EventEntry }) {
  return (
    <article
      className={cn(
        'relative grid grid-cols-[80px_minmax(0,1fr)] gap-x-3 border-b border-line py-4 sm:flex sm:flex-col sm:border-0 sm:py-0',
        className,
      )}
    >
      <div className="relative row-span-5 w-full self-start [&_[role=img]]:p-2 [&_[role=img]>span]:hidden sm:[&_[role=img]]:p-[18px] sm:[&_[role=img]>span]:block">
        <EntryCover entry={entry} />
        <span className="absolute left-3 top-3 hidden whitespace-nowrap rounded-full border-[1.5px] border-foreground bg-card px-3 py-1 text-sm font-bold text-foreground sm:inline-flex">
          {jujuyEntryLabel(entry.startsAt).split(' · ')[0]}
        </span>
      </div>
      <Link
        aria-label={`Me interesa: ${entry.title}`}
        className="absolute right-0 top-3 z-10 flex size-11 touch-manipulation items-center justify-center rounded-full border-[1.5px] border-foreground bg-card text-foreground outline-none hover:bg-secondary focus-visible:ring-[3px] focus-visible:ring-ring sm:right-3"
        href={`${fichaHref(entry)}#event-actions`}
      >
        <Heart aria-hidden="true" className="size-5" />
      </Link>
      <h3 className="pr-12 font-sans text-base font-extrabold leading-[1.22] tracking-[-0.02em] text-foreground sm:mt-3 sm:pr-0">
        <Link
          className="inline-flex min-h-11 items-center outline-none transition-colors after:absolute after:inset-0 after:rounded-2xl after:content-[''] hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          href={fichaHref(entry)}
        >
          {entry.title}
        </Link>
      </h3>
      <div className="hidden sm:block">
        <EventBackingLabel backing={entry.backing} />
      </div>
      <div className="mt-2 hidden flex-wrap gap-2 sm:flex">
        <TipoPill category={entry.category} />
        {entry.nearby ? (
          <span className={cn(pill, 'border-transparent bg-[#F1EEE4] text-secondary-foreground')}>
            <MapPin aria-hidden="true" className="size-3" strokeWidth={2.3} />
            Facultad cercana
          </span>
        ) : null}
        {entry.isFree ? (
          <span className={cn(pill, 'border-transparent bg-success/12 text-success-ink')}>
            Gratis
          </span>
        ) : null}
      </div>
      <p className="mt-2 pr-10 font-sans text-sm font-bold leading-normal text-muted-foreground sm:pr-0">
        <time dateTime={entry.startsAt}>{jujuyEntryLabel(entry.startsAt)}</time>
        {' · '}
        <abbr className="no-underline" title={entry.faculty.name}>
          {entry.faculty.shortName}
        </abbr>
        {' · '}
        <span>{entry.modality === 'VIRTUAL' ? 'Virtual' : entry.place}</span>
      </p>
      <TagChips
        className="relative z-[1] col-start-2 mt-2 w-fit"
        href="/eventos"
        tags={entry.tags}
      />
      <InterestCount className="col-start-2 mt-2" count={entry.interestCount} />
    </article>
  );
}
