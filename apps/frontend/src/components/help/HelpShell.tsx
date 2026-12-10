import type { ReactNode } from 'react';
import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { ArrowRight, BookOpen, CircleHelp, FileText, ShieldCheck, Star } from 'lucide-react';

import { focusRing, Illustration, illustrations, SectionEyebrow } from '@/components/home/home-ui';
import { Breadcrumb, PageTitle } from '@/components/ui/shadcn';

export type HelpSectionLink = { id: string; label: string; icon: LucideIcon };
export const helpLink = `inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-bold text-link hover:underline ${focusRing}`;

export function HelpShell({
  title,
  lead,
  accent,
  art,
  description,
  children,
}: {
  title: string;
  lead: string;
  accent: string;
  art?: keyof typeof illustrations;
  description: string;
  children: ReactNode;
}) {
  return (
    <article className="page-container grid min-w-0 gap-8 pb-16 pt-4 font-sans sm:pt-5 [&_a]:touch-manipulation [&_button]:touch-manipulation [&_input]:touch-manipulation [&_summary]:touch-manipulation [&_h1]:text-balance [&_h2]:text-balance [&_h3]:text-balance">
      <Breadcrumb items={[{ label: 'Inicio', href: '/' }, { label: title }]} />
      <header
        className={`grid min-w-0 items-end gap-4 ${art ? 'grid-cols-[minmax(0,1fr)_88px] lg:grid-cols-[minmax(0,1fr)_230px] lg:gap-x-10' : 'grid-cols-1'}`}
      >
        <div className="min-w-0">
          <SectionEyebrow className="text-sm">
            {title === 'Normas de la comunidad' ? title : 'Ayuda'}
          </SectionEyebrow>
          <PageTitle
            className="mt-4 text-[2.5rem] sm:text-6xl lg:text-[4.125rem]"
            lead={lead}
            accent={accent}
            breakBeforeAccent={title === 'Normas de la comunidad'}
          />
        </div>
        {art && (
          <Illustration
            name={art}
            className={`h-auto w-full justify-self-end lg:col-start-2 lg:row-span-2 lg:row-start-1 ${art === 'gatoChecklist' ? 'lg:w-[230px]' : art === 'gatoTrofeo' ? 'lg:w-[190px]' : 'lg:w-[170px]'}`}
            sizes="(max-width: 1023px) 88px, 230px"
            preload
          />
        )}
        <p
          className={`max-w-[68ch] text-base font-medium leading-relaxed text-secondary-foreground ${art ? 'col-span-2 lg:col-span-1' : ''}`}
        >
          {description}
        </p>
      </header>
      {children}
    </article>
  );
}

export function HelpIndex({ sections }: { sections: readonly HelpSectionLink[] }) {
  return (
    <aside className="min-w-0 lg:sticky lg:top-6">
      <nav
        aria-label="En esta página"
        className="rounded-2xl border-[1.5px] border-foreground bg-card p-2"
      >
        <p className="px-3 pb-2 pt-3 text-sm font-extrabold">En esta página</p>
        <ul className="grid grid-cols-2 gap-1 lg:grid-cols-1">
          {sections.map(({ id, label, icon: Icon }) => (
            <li key={id} className="min-w-0">
              <a
                href={`#${id}`}
                className={`flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold hover:bg-secondary ${focusRing}`}
              >
                <Icon aria-hidden="true" className="size-4 shrink-0 text-link" />
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="mt-4 hidden lg:block">
        <RelatedHelp />
      </div>
    </aside>
  );
}

export function HelpSection({
  id,
  title,
  icon: Icon = BookOpen,
  children,
}: {
  id: string;
  title: string;
  icon?: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={`${id}-heading`}
      id={id}
      className="grid scroll-mt-6 gap-4 border-t border-line py-8 first:border-t-0 first:pt-0 [&>p]:max-w-[75ch] [&>ul]:max-w-[75ch]"
    >
      <h2
        id={`${id}-heading`}
        className="flex items-center gap-3 text-2xl font-extrabold tracking-[-0.03em] text-balance sm:text-[1.75rem]"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-xl border-[1.5px] border-foreground bg-secondary">
          <Icon aria-hidden="true" className="size-5 text-link" />
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export function RelatedHelp({ includeTerms = false }: { includeTerms?: boolean }) {
  return (
    <nav
      aria-label="También te puede servir"
      className="rounded-2xl border-[1.5px] border-foreground bg-card p-5"
    >
      <h2 className="text-lg font-extrabold text-balance">También te puede servir</h2>
      <ul className="mt-2 grid gap-1">
        {[
          { href: '/normas', label: 'Normas de la comunidad', icon: ShieldCheck },
          { href: '/puntos', label: 'Cómo funcionan los puntos', icon: Star },
          { href: '/ayuda/preguntas-frecuentes', label: 'Preguntas frecuentes', icon: CircleHelp },
          ...(includeTerms
            ? [{ href: '/ayuda/terminos', label: 'Términos y privacidad', icon: FileText }]
            : []),
        ].map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link href={href} className={helpLink}>
              <Icon aria-hidden="true" className="size-4 shrink-0" />
              {label}
              <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
