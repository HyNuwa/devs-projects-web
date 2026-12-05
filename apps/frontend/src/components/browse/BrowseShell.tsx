import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';

import {
  focusRing,
  HandNote,
  Illustration,
  illustrations,
  SectionEyebrow,
} from '@/components/home/home-ui';
import { Breadcrumb, type BreadcrumbItem, PageTitle } from '@/components/ui/shadcn';
import { cn } from '@/components/ui/shadcn/utils';

/** Page frame shared by the four browsing steps (openspec academic-structure/browsing). */
export function BrowseShell({ trail, children }: { trail: BreadcrumbItem[]; children: ReactNode }) {
  return (
    <article className="page-container grid grid-cols-[minmax(0,1fr)] gap-8 pb-16 pt-4 font-sans sm:gap-10 sm:pt-5">
      <Breadcrumb aria-label="Ruta" className="min-h-11" items={trail} />
      {children}
    </article>
  );
}

/**
 * Splits a name in two halves by words for the concept's two-tone titles:
 * «Universidad Nacional / de Jujuy», «Ingeniería / Informática».
 */
export function splitTitle(name: string): { lead: string; accent?: string } {
  const words = name.trim().split(/\s+/);
  if (words.length < 2) return { lead: name };
  const half = Math.ceil(words.length / 2);
  return { lead: words.slice(0, half).join(' '), accent: words.slice(half).join(' ') };
}

/** The hero of a browsing step: badge, eyebrow, two-tone title, description and art. */
export function BrowseHero({
  badge,
  eyebrow,
  title,
  description,
  art,
  note,
  aside,
  children,
}: {
  badge?: ReactNode;
  eyebrow: ReactNode;
  title: { lead: string; accent?: string };
  description: string;
  art?: keyof typeof illustrations;
  note?: string;
  aside?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="relative grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)] lg:items-start">
      <div className="relative min-w-0">
        <div className="flex items-center gap-4">
          {badge}
          <div className="min-w-0">{eyebrow}</div>
        </div>
        <PageTitle
          accent={title.accent}
          breakBeforeAccent
          className="mt-4 text-balance break-words text-[2.75rem] leading-[0.92] tracking-[-0.055em] sm:text-6xl lg:text-[4.25rem]"
          lead={title.lead}
        />
        <p className="mt-4 max-w-[34rem] text-base font-medium leading-relaxed text-secondary-foreground sm:text-[1.0625rem]">
          {description}
        </p>
        {children}
      </div>
      {aside}
      {art ? (
        <div aria-hidden="true" className="relative hidden md:block">
          <Illustration className="h-auto w-full max-w-[32rem]" name={art} preload sizes="512px" />
          {note ? (
            <HandNote className="absolute -top-2 left-0 w-28 -rotate-6 lg:-left-16">
              {note}
            </HandNote>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

/** «Materias · Paso 1» style label with the concept's square bullet. */
export function Eyebrow({ children }: { children: ReactNode }) {
  return <SectionEyebrow className="break-words">{children}</SectionEyebrow>;
}

/** The section heading of a browsing step: eyebrow, title and muted subtitle. */
export function BrowseSectionHeader({
  eyebrow,
  id,
  title,
  subtitle,
}: {
  eyebrow: string;
  id: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="min-w-0">
      <SectionEyebrow className="mb-2.5">{eyebrow}</SectionEyebrow>
      <h2
        className="text-balance text-[1.625rem] font-extrabold leading-tight tracking-[-0.035em] text-foreground sm:text-[1.875rem]"
        id={id}
      >
        {title}
      </h2>
      {subtitle ? (
        <p className="mt-1.5 text-[0.9375rem] font-medium text-muted-foreground">{subtitle}</p>
      ) : null}
    </div>
  );
}

/** A count label in Spanish: «1 carrera», «6 carreras». */
export function count(value: number, one: string, many: string) {
  return `${value.toLocaleString('es-AR')} ${value === 1 ? one : many}`;
}

/** Pastel tiles for icons and initials, each with a text tone of at least 4.5:1. */
export const tiles = [
  'bg-pastel-blue text-link',
  'bg-pastel-orange text-orange-ink',
  'bg-pastel-lime text-[var(--dp-green-ink)]',
  'bg-pastel-pink text-[var(--dp-red-ink)]',
  'bg-pastel-mint text-[var(--dp-green-ink)]',
] as const;

export const tile = (index: number) => tiles[index % tiles.length];

/** Initials shrink with their length so «UNCuyo» fits the tile as «UBA» does. */
export function Initials({ children }: { children: string }) {
  const size =
    children.length <= 3 ? 'text-lg' : children.length === 4 ? 'text-base' : 'text-[0.8125rem]';
  return <span className={size}>{children}</span>;
}

/** The square tile with initials or an icon that leads cards and heroes. Decorative. */
export function Tile({
  children,
  className,
  tone,
}: {
  children: ReactNode;
  className?: string;
  tone: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-14 shrink-0 items-center justify-center rounded-2xl border-[1.5px] border-foreground text-lg font-black tracking-[-0.04em]',
        tone,
        className,
      )}
    >
      {children}
    </span>
  );
}

/**
 * The card action: filled when the item has published materials, outlined
 * otherwise, in place of the concept's «Activa» and «Próximamente» marks.
 */
export function CardAction({
  children,
  filled,
  href,
  className,
}: {
  children: ReactNode;
  filled: boolean;
  href: string;
  className?: string;
}) {
  return (
    <Link
      className={cn(
        'inline-flex min-h-11 w-fit items-center gap-2 rounded-[11px] border-[1.5px] border-foreground px-4 text-sm font-bold transition-colors',
        filled
          ? 'bg-primary text-primary-foreground hover:bg-link'
          : 'bg-card text-foreground hover:bg-secondary',
        focusRing,
        className,
      )}
      data-variant={filled ? 'filled' : 'outline'}
      href={href}
    >
      {children}
      <ArrowRight aria-hidden="true" className="size-4" strokeWidth={2.2} />
    </Link>
  );
}

/** One fact with its icon, as the concept's card footers show them. */
export function Fact({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[0.8125rem] font-semibold text-secondary-foreground">
      <span aria-hidden="true" className="text-link [&_svg]:size-4">
        {icon}
      </span>
      {children}
    </span>
  );
}

export const cardClassName =
  'flex min-w-0 flex-col rounded-2xl border-[1.5px] border-foreground bg-card p-5';

/** The closing card that offers «Pedí tu carrera» with a cat. */
export function AskCard({
  eyebrow,
  title,
  text,
  href,
  art,
  tone,
}: {
  eyebrow: string;
  title: string;
  text: string;
  href: string;
  art: keyof typeof illustrations;
  tone: 'pink' | 'blue';
}) {
  return (
    <aside
      aria-label={title}
      className={cn(
        'relative flex min-h-60 min-w-0 flex-col overflow-hidden rounded-2xl border-[1.5px] border-foreground p-5 sm:p-6',
        tone === 'pink' ? 'bg-pastel-pink' : 'bg-pastel-blue',
      )}
    >
      <p
        className={cn(
          'text-xs font-extrabold uppercase tracking-[0.16em]',
          tone === 'pink' ? 'text-[var(--dp-red-ink)]' : 'text-link',
        )}
      >
        {eyebrow}
      </p>
      <h3 className="text-balance mt-2.5 text-[1.4375rem] font-extrabold leading-[1.08] tracking-[-0.035em]">
        {title}
      </h3>
      <p className="mt-2.5 max-w-[15rem] text-sm font-medium leading-snug text-foreground">
        {text}
      </p>
      <div className="relative z-10 mt-auto pt-4">
        <CardAction filled href={href}>
          Pedí tu carrera
        </CardAction>
      </div>
      <Illustration
        className="pointer-events-none absolute -bottom-2.5 -right-4 h-auto w-28"
        name={art}
        sizes="112px"
      />
    </aside>
  );
}
