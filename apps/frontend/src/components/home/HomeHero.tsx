'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BookOpen,
  FileCheck2,
  FileText,
  GraduationCap,
  LoaderCircle,
  MessagesSquare,
  Search,
} from 'lucide-react';

import { eventSuggestionDetail, eventSuggestionHref } from '@/components/events/event-search';
import { intents, noticePath } from '@/lib/classifieds-client';
import { Button } from '@/components/ui/shadcn/button';
import { Input } from '@/components/ui/shadcn/input';
import { PageTitle } from '@/components/ui/shadcn/page-title';
import { cn } from '@/components/ui/shadcn/utils';
import { getGroupedSuggestions } from '@/lib/discovery-client';
import type { GroupedDiscoverySuggestions } from '@/types/discovery';

import { Illustration, SectionEyebrow, focusRing } from './home-ui';

/** The concept's pastel shortcut chips: four resource types and Experiencias. */
const shortcuts = [
  {
    label: 'Parciales',
    href: '/buscar?resourceType=PARCIAL',
    Icon: FileText,
    tint: 'bg-pastel-pink',
  },
  {
    label: 'Finales',
    href: '/buscar?resourceType=FINAL',
    Icon: GraduationCap,
    tint: 'bg-pastel-blue',
  },
  {
    label: 'Apuntes',
    href: '/buscar?resourceType=APUNTE',
    Icon: BookOpen,
    tint: 'bg-pastel-orange',
  },
  {
    label: 'Resúmenes',
    href: '/buscar?resourceType=RESUMEN',
    Icon: FileCheck2,
    tint: 'bg-pastel-lime',
  },
  { label: 'Experiencias', href: '/experiencias', Icon: MessagesSquare, tint: 'bg-[#E5E8EF]' },
] as const;

type SuggestionState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; suggestions: GroupedDiscoverySuggestions }
  | { status: 'error' };

function toSearchHref(parameters: Record<string, string>) {
  return `/buscar?${new URLSearchParams(parameters).toString()}`;
}

/**
 * The Portada hero from the concept: eyebrow, the two-line «Tu mochila / de estudio»
 * title, the promise, the search with grouped suggestions, the shortcut chips and
 * the blue cat illustration (between the promise and the search on phones).
 */
export function HomeHero() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [suggestionState, setSuggestionState] = useState<SuggestionState>({ status: 'idle' });
  const trimmedQuery = query.trim();
  const showSuggestions = isSearchFocused && trimmedQuery.length > 0;

  useEffect(() => {
    if (!trimmedQuery) {
      return;
    }

    let isCurrentRequest = true;
    const timeoutId = window.setTimeout(() => {
      setSuggestionState({ status: 'loading' });
      getGroupedSuggestions({ q: trimmedQuery })
        .then((suggestions) => {
          if (isCurrentRequest) {
            setSuggestionState({ status: 'ready', suggestions });
          }
        })
        .catch(() => {
          if (isCurrentRequest) {
            setSuggestionState({ status: 'error' });
          }
        });
    }, 180);

    return () => {
      isCurrentRequest = false;
      window.clearTimeout(timeoutId);
    };
  }, [trimmedQuery]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (trimmedQuery) {
      router.push(toSearchHref({ q: trimmedQuery }));
    }
  };

  const events =
    suggestionState.status === 'ready' ? (suggestionState.suggestions.events ?? []) : [];
  const classifieds =
    suggestionState.status === 'ready' ? (suggestionState.suggestions.classifieds ?? []) : [];
  const hasSuggestions =
    suggestionState.status === 'ready' &&
    (suggestionState.suggestions.subjects.length > 0 ||
      suggestionState.suggestions.materials.length > 0 ||
      events.length > 0 ||
      classifieds.length > 0);

  return (
    <section aria-labelledby="home-hero-title" className="relative z-10">
      <div className="page-container grid gap-x-8 pt-6 lg:grid-cols-[minmax(0,591px)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:pt-5">
        <div className="pt-1.5 lg:col-start-1 lg:row-start-1">
          <SectionEyebrow>Comunidad estudiantil</SectionEyebrow>
          <div className="relative">
            <PageTitle
              accent="de estudio"
              breakBeforeAccent
              className="mt-2.5 text-[clamp(2.875rem,12vw,8.375rem)] leading-[0.86] tracking-[-0.075em] sm:text-[clamp(2.875rem,12vw,8.375rem)] lg:leading-[0.83]"
              id="home-hero-title"
              lead="Tu mochila"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-[580px] top-1 hidden size-[62px] xl:block"
              data-slot="hero-burst"
            >
              <span className="absolute left-[22px] top-0 block h-[26px] w-2 rotate-[20deg] rounded bg-[#FD4F8D]" />
              <span className="absolute left-10 top-[18px] block h-[25px] w-2 rotate-[52deg] rounded bg-[#FD4F8D]" />
              <span className="absolute left-[50px] top-[38px] block h-[23px] w-2 rotate-[84deg] rounded bg-[#FD4F8D]" />
            </span>
          </div>
          <p className="mt-4 max-w-[580px] font-sans text-base font-medium leading-[1.48] text-secondary-foreground sm:text-lg lg:mt-[22px]">
            Reuní parciales, apuntes y experiencias para preparar tus materias con una ruta clara.
            Entre todos, llegamos más lejos.
          </p>
        </div>

        <div className="relative mx-auto mt-4 aspect-[4/3] w-full max-w-[420px] overflow-hidden sm:max-w-[560px] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mx-0 lg:mt-0 lg:aspect-auto lg:h-[545px] lg:max-w-none">
          <Illustration
            alt="Ilustración: el gato de DevsProject sobre libros de Estudiar, Compartir y Avanzar, con una mochila, un cuaderno, apuntes y una laptop"
            className="h-auto w-full lg:absolute lg:left-0 lg:top-0 lg:w-[800px] lg:max-w-none"
            name="heroMochila"
            preload
            sizes="(min-width: 1024px) 800px, (min-width: 640px) 560px, 92vw"
          />
        </div>

        <div className="lg:col-start-1 lg:row-start-2">
          <div
            className="relative mt-5 lg:mt-[26px]"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) {
                setIsSearchFocused(false);
              }
            }}
            onFocus={() => setIsSearchFocused(true)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setIsSearchFocused(false);
            }}
          >
            <form
              aria-label="Buscar recursos académicos"
              className="flex items-center gap-3 rounded-[14px] border-2 border-foreground bg-card py-1.5 pl-4 pr-1.5 focus-within:ring-[3px] focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background"
              onSubmit={handleSubmit}
              role="search"
            >
              <Search
                aria-hidden="true"
                className="size-5 shrink-0 text-foreground"
                strokeWidth={2.1}
              />
              <label className="sr-only" htmlFor="homepage-discovery-query">
                Buscá materia, parcial o apunte
              </label>
              <Input
                className="min-h-11 min-w-0 flex-1 rounded-sm border-0 bg-transparent px-0 text-[0.96875rem] font-medium shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
                id="homepage-discovery-query"
                name="q"
                aria-controls={showSuggestions ? 'homepage-suggestions' : undefined}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setSuggestionState({ status: 'idle' });
                  setIsSearchFocused(true);
                }}
                placeholder="Buscá materia, parcial o apunte…"
                type="search"
                value={query}
              />
              <Button
                aria-label="Buscar"
                className="min-w-11 shrink-0 rounded-md px-3 sm:px-6"
                type="submit"
              >
                <span className="hidden sm:inline">Buscar</span>
                <ArrowRight aria-hidden="true" className="size-4" strokeWidth={2.2} />
              </Button>
            </form>

            {showSuggestions ? (
              <div
                aria-label="Sugerencias de búsqueda"
                aria-live="polite"
                id="homepage-suggestions"
                className="absolute inset-x-0 z-20 mt-2 max-h-[min(60dvh,32rem)] overflow-y-auto rounded-xl border-[1.5px] border-foreground bg-card shadow-pop"
              >
                {suggestionState.status === 'idle' || suggestionState.status === 'loading' ? (
                  <p className="flex items-center gap-2 px-4 py-4 font-sans text-sm text-muted-foreground">
                    <LoaderCircle aria-hidden="true" className="size-4 animate-spin text-primary" />
                    Buscando coincidencias…
                  </p>
                ) : null}

                {suggestionState.status === 'ready' && hasSuggestions ? (
                  <div className="grid grid-cols-1">
                    <section aria-labelledby="homepage-subject-suggestions">
                      <h2
                        className="border-b border-border bg-secondary px-4 py-3 font-sans text-xs font-extrabold uppercase tracking-[0.08em] text-primary"
                        id="homepage-subject-suggestions"
                      >
                        Materias
                      </h2>
                      {suggestionState.suggestions.subjects.map((subject) => (
                        <Link
                          className="block border-b border-line px-4 py-3 font-sans outline-none transition-colors hover:bg-secondary focus-visible:bg-secondary"
                          href={toSearchHref({ q: subject.name, subjectId: subject.id })}
                          key={subject.id}
                        >
                          <span className="block text-sm font-bold text-foreground">
                            {subject.name}
                          </span>
                          <span className="mt-1 block text-xs text-muted-foreground">
                            Materia{subject.code ? ` · ${subject.code}` : ''}
                          </span>
                        </Link>
                      ))}
                      {suggestionState.suggestions.subjects.length === 0 ? (
                        <p className="px-4 py-3 text-sm text-muted-foreground">
                          Sin materias coincidentes.
                        </p>
                      ) : null}
                    </section>
                    <section
                      aria-labelledby="homepage-material-suggestions"
                      className="border-t border-line"
                    >
                      <h2
                        className="border-b border-border bg-secondary px-4 py-3 font-sans text-xs font-extrabold uppercase tracking-[0.08em] text-primary"
                        id="homepage-material-suggestions"
                      >
                        Recursos
                      </h2>
                      {suggestionState.suggestions.materials.map((material) => (
                        <Link
                          className="block border-b border-line px-4 py-3 font-sans outline-none transition-colors hover:bg-secondary focus-visible:bg-secondary"
                          href={toSearchHref({
                            q: material.title,
                            subjectId: material.subject.id,
                          })}
                          key={material.id}
                        >
                          <span className="block text-sm font-bold text-foreground">
                            {material.title}
                          </span>
                          <span className="mt-1 block text-xs text-muted-foreground">
                            Recurso · {material.resourceType.replaceAll('_', ' ')} ·{' '}
                            {material.subject.name}
                          </span>
                        </Link>
                      ))}
                      {suggestionState.suggestions.materials.length === 0 ? (
                        <p className="px-4 py-3 text-sm text-muted-foreground">
                          Sin recursos coincidentes.
                        </p>
                      ) : null}
                    </section>
                    {events.length > 0 ? (
                      <section
                        aria-labelledby="homepage-event-suggestions"
                        className="border-t border-line"
                      >
                        <h2
                          className="border-b border-border bg-secondary px-4 py-3 font-sans text-xs font-extrabold uppercase tracking-[0.08em] text-primary"
                          id="homepage-event-suggestions"
                        >
                          Eventos
                        </h2>
                        {events.map((event) => (
                          <Link
                            className="block border-b border-line px-4 py-3 font-sans outline-none transition-colors hover:bg-secondary focus-visible:bg-secondary"
                            href={eventSuggestionHref(event)}
                            key={event.id}
                          >
                            <span className="block text-sm font-bold text-foreground">
                              {event.title}
                            </span>
                            <span className="mt-1 block text-xs text-muted-foreground">
                              Evento · {eventSuggestionDetail(event)}
                            </span>
                          </Link>
                        ))}
                      </section>
                    ) : null}
                    {classifieds.length > 0 ? (
                      <section
                        aria-labelledby="homepage-classified-suggestions"
                        className="border-t border-line"
                      >
                        <h2
                          id="homepage-classified-suggestions"
                          className="border-b border-border bg-secondary px-4 py-3 font-sans text-xs font-extrabold uppercase text-primary"
                        >
                          Clasificados
                        </h2>
                        {classifieds.map((notice) => (
                          <Link
                            className="block border-b border-line px-4 py-3 hover:bg-secondary focus-visible:bg-secondary"
                            href={noticePath(notice.id)}
                            key={notice.id}
                          >
                            <span className="block text-sm font-bold">{notice.title}</span>
                            <span className="block text-xs text-muted-foreground">
                              {intents[notice.intent]}
                            </span>
                          </Link>
                        ))}
                      </section>
                    ) : null}
                  </div>
                ) : null}

                {suggestionState.status === 'ready' && !hasSuggestions ? (
                  <p className="px-4 py-4 text-sm text-muted-foreground">
                    No encontramos coincidencias. Probá con otro nombre o tipo de material.
                  </p>
                ) : null}

                {suggestionState.status === 'error' ? (
                  <p className="px-4 py-4 text-sm text-muted-foreground">
                    No pudimos buscar ahora. Conservamos tu consulta para que puedas intentarlo de
                    nuevo.
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>

          <nav
            aria-label="Atajos por tipo de recurso"
            className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 lg:mt-5"
          >
            {shortcuts.map(({ Icon, href, label, tint }) => (
              <Link
                className={cn(
                  'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-[13px] px-3 font-sans text-[0.84375rem] font-bold text-foreground transition-[filter] hover:brightness-95 lg:min-h-[52px]',
                  tint,
                  focusRing,
                )}
                href={href}
                key={label}
              >
                <Icon aria-hidden="true" className="size-4" strokeWidth={2} />
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </section>
  );
}
