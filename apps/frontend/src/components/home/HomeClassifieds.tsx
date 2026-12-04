'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Cpu,
  LayoutGrid,
  MapPin,
  MoreHorizontal,
  Package,
  Search,
  Tag,
} from 'lucide-react';

import { cn } from '@/components/ui/shadcn/utils';
import {
  intents,
  listNotices,
  noticePath,
  noticePhoto,
  noticePrice,
  type Notice,
} from '@/lib/classifieds-client';
import { useUbicacionStore } from '@/stores/ubicacionStore';

import { HandNote, Illustration, SectionEyebrow, cardActionClassName, focusRing } from './home-ui';

const HOME_LIMIT = 4;

/** The concept's filter chips, each a real filter of `GET /classifieds` (tab=items). */
export const classifiedFilters = [
  { id: 'all', label: 'Todos', params: {}, Icon: LayoutGrid, tint: 'bg-pastel-blue' },
  { id: 'sell', label: 'Vendo', params: { intent: 'SELL' }, Icon: Tag, tint: 'bg-pastel-pink' },
  {
    id: 'seek',
    label: 'Busco',
    params: { intent: 'SEEK_ITEM' },
    Icon: Search,
    tint: 'bg-pastel-blue',
  },
  {
    id: 'books',
    label: 'Libros',
    params: { category: 'BOOKS' },
    Icon: BookOpen,
    tint: 'bg-pastel-orange',
  },
  {
    id: 'tech',
    label: 'Tecnología',
    params: { category: 'TECHNOLOGY' },
    Icon: Cpu,
    tint: 'bg-pastel-lime',
  },
  {
    id: 'other',
    label: 'Otros',
    params: { category: 'OTHER' },
    Icon: MoreHorizontal,
    tint: 'bg-[#E5E8EF]',
  },
] as const;

type FilterId = (typeof classifiedFilters)[number]['id'];

type ListState =
  { key: string; status: 'ready'; items: Notice[] } | { key: string; status: 'error' };

function filterParams(id: FilterId) {
  const filter = classifiedFilters.find((item) => item.id === id) ?? classifiedFilters[0];
  return new URLSearchParams({ tab: 'items', ...filter.params });
}

/** Intent badge on the photo: navy text on the concept's pink and blue (white fails contrast). */
function IntentBadge({ intent }: { intent: Notice['intent'] }) {
  return (
    <span
      className={cn(
        'absolute left-2 top-2 inline-flex items-center gap-1 rounded-[7px] px-2 py-1 font-sans text-xs font-extrabold text-foreground',
        intent === 'SELL' ? 'bg-[#FD4F8D]' : 'bg-pastel-blue',
      )}
    >
      {intent === 'SELL' ? (
        <Tag aria-hidden="true" className="size-3" strokeWidth={2.4} />
      ) : (
        <Search aria-hidden="true" className="size-3" strokeWidth={2.4} />
      )}
      {intents[intent]}
    </span>
  );
}

function NoticeCard({ notice }: { notice: Notice }) {
  const photo = [...notice.photos].sort((a, b) => a.position - b.position)[0];
  const price = noticePrice(notice);
  return (
    <article className="flex h-full flex-col rounded-[15px] border-[1.5px] border-foreground bg-card p-2.5">
      <div className="relative overflow-hidden rounded-[11px] border-[1.5px] border-foreground bg-muted">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- a photo served by the API host
          <img
            alt=""
            className="block h-[118px] w-full object-cover"
            height={118}
            loading="lazy"
            src={noticePhoto(notice.id, photo.id)}
            width={240}
          />
        ) : (
          <span aria-hidden="true" className="flex h-[118px] items-center justify-center">
            <Package className="size-9 text-muted-foreground" strokeWidth={1.5} />
          </span>
        )}
        <IntentBadge intent={notice.intent} />
      </div>
      <h3 className="mt-3 font-sans text-[0.90625rem] font-extrabold leading-tight tracking-[-0.02em] text-foreground">
        {notice.title}
      </h3>
      {price ? (
        <p className="mt-1.5 font-sans text-lg font-extrabold tracking-[-0.025em] text-link">
          {price}
        </p>
      ) : null}
      <p className="mt-1.5 flex items-center gap-1.5 font-sans text-xs font-semibold text-muted-foreground">
        <MapPin aria-hidden="true" className="size-3.5" strokeWidth={2} />
        {notice.faculty.shortName}
      </p>
      <Link
        aria-label={`Ver publicación: ${notice.title}`}
        className={cn(cardActionClassName, 'mt-auto w-full')}
        href={noticePath(notice.id)}
      >
        Ver publicación
        <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={2.2} />
      </Link>
    </article>
  );
}

/** «¿Tenés algo para publicar?», the pink card that closes the row. */
function PublishCard() {
  return (
    <aside
      aria-labelledby="home-publish-card"
      className="relative flex min-h-[260px] flex-col overflow-hidden rounded-2xl border-[1.5px] border-foreground bg-pastel-pink p-[18px]"
    >
      <h3
        className="max-w-[176px] font-sans text-[1.375rem] font-extrabold leading-[1.1] tracking-[-0.035em] text-foreground"
        id="home-publish-card"
      >
        ¿Tenés algo para publicar?
      </h3>
      <p className="mt-2.5 max-w-[168px] font-sans text-[0.8125rem] font-medium leading-snug text-foreground">
        Dale una segunda vida a tus cosas o encontrá lo que necesitás. Entre estudiantes, nos
        ayudamos.
      </p>
      <Link
        className={cn(
          'relative z-10 mt-auto inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[11px] border-[1.5px] border-foreground bg-primary px-4 font-sans text-sm font-bold text-primary-foreground hover:bg-primary/90',
          focusRing,
        )}
        href="/clasificados/nuevo"
      >
        Publicar gratis
        <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={2.2} />
      </Link>
      <Illustration
        className="pointer-events-none absolute -right-3.5 top-[92px] h-auto w-[116px]"
        name="gatoCargando"
        sizes="116px"
      />
    </aside>
  );
}

/**
 * «Entre estudiantes» from the concept: the latest public classifieds (Vendo and
 * Busco) with working filter chips, and the publish card. A filter without
 * avisos shows its empty state; the publish card always stays.
 */
export function HomeClassifieds() {
  const [filter, setFilter] = useState<FilterId>('all');
  const [state, setState] = useState<ListState | null>(null);
  const locationReady = useUbicacionStore((store) => store.ready);
  const preferredFacultyId = useUbicacionStore((store) => store.ubicacion?.facultyId);
  const params = filterParams(filter);
  const key = `${filter}:${preferredFacultyId ?? ''}`;

  useEffect(() => {
    if (!locationReady) return;
    let active = true;
    const request = filterParams(filter);
    if (preferredFacultyId) request.set('preferredFacultyId', preferredFacultyId);
    listNotices(request)
      .then((page) => {
        if (active) setState({ key, status: 'ready', items: page.items.slice(0, HOME_LIMIT) });
      })
      .catch(() => {
        if (active) setState({ key, status: 'error' });
      });
    return () => {
      active = false;
    };
  }, [filter, key, locationReady, preferredFacultyId]);

  const current = state?.key === key ? state : null;

  return (
    <section
      aria-labelledby="home-classifieds"
      className="page-container relative mt-12 lg:mt-[50px]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-7 left-[42%] hidden h-[370px] w-[58%] max-w-[831px] overflow-hidden xl:block"
      >
        <Illustration
          className="absolute -top-1.5 left-3 h-auto w-[820px] max-w-none"
          name="heroClasificados"
          sizes="820px"
        />
      </div>
      <HandNote className="absolute left-[640px] top-1 hidden w-32 -rotate-[4deg] xl:block">
        mismas ideas, más oportunidades ☺
      </HandNote>
      <HandNote className="absolute right-4 top-2.5 hidden w-28 rotate-[4deg] text-[1.1875rem] xl:block">
        circula, aprende, reutiliza
      </HandNote>

      <div className="relative flex items-end justify-between gap-4 xl:w-[600px]">
        <div>
          <SectionEyebrow className="mb-2.5">Compra / venta</SectionEyebrow>
          <h2
            className="font-sans text-[1.625rem] font-extrabold leading-tight tracking-[-0.035em] text-foreground sm:text-[3.5rem] sm:leading-[0.92] sm:tracking-[-0.05em]"
            id="home-classifieds"
          >
            Entre <br className="hidden sm:inline" />
            <span className="sm:text-link">estudiantes</span>
            <span aria-hidden="true" className="hidden text-orange sm:inline">
              .
            </span>
          </h2>
          <p className="mt-3 hidden font-sans text-base font-medium text-secondary-foreground sm:block">
            Publicaciones recientes de la comunidad.
          </p>
        </div>
        <Link
          className={cn(
            'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-sm font-sans text-sm font-bold text-link hover:underline xl:hidden',
            focusRing,
          )}
          href={`/clasificados?${params.toString()}`}
        >
          Clasificados
          <ArrowRight aria-hidden="true" className="size-4" strokeWidth={2.2} />
        </Link>
      </div>

      <div
        aria-label="Filtrar publicaciones"
        className="relative -mx-4 mt-[18px] flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
        role="group"
      >
        {classifiedFilters.map(({ Icon, id, label, tint }) => {
          const selected = id === filter;
          return (
            <button
              aria-pressed={selected}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-[11px] px-3 font-sans text-sm font-bold transition-colors',
                selected
                  ? 'bg-primary text-primary-foreground'
                  : cn(tint, 'text-foreground hover:brightness-95'),
                focusRing,
              )}
              key={id}
              onClick={() => setFilter(id)}
              type="button"
            >
              <Icon aria-hidden="true" className="size-4" strokeWidth={2} />
              {label}
            </button>
          );
        })}
      </div>

      <div className="relative mt-6 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,296px)]">
        {current === null ? (
          <p
            aria-live="polite"
            className="font-sans text-sm text-secondary-foreground sm:col-span-2 lg:col-span-4"
          >
            Cargando publicaciones…
          </p>
        ) : null}
        {current?.status === 'error' ? (
          <p className="rounded-[15px] border-[1.5px] border-dashed border-border bg-card p-5 font-sans text-sm text-secondary-foreground sm:col-span-2 lg:col-span-4">
            No pudimos cargar las publicaciones. Probá de nuevo en un rato.
          </p>
        ) : null}
        {current?.status === 'ready' && current.items.length === 0 ? (
          <p className="rounded-[15px] border-[1.5px] border-dashed border-border bg-card p-5 font-sans text-sm text-secondary-foreground sm:col-span-2 lg:col-span-4">
            Todavía no hay publicaciones {filter === 'all' ? 'de la comunidad' : 'con este filtro'}.
          </p>
        ) : null}
        {current?.status === 'ready' && current.items.length > 0 ? (
          <ul
            className="-mx-4 flex snap-x gap-3.5 overflow-x-auto px-4 pb-2 sm:col-span-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:col-span-4 lg:grid-cols-4"
            role="list"
          >
            {current.items.map((notice) => (
              <li className="w-[46%] shrink-0 snap-start sm:w-auto" key={notice.id}>
                <NoticeCard notice={notice} />
              </li>
            ))}
          </ul>
        ) : null}
        <div className="hidden sm:col-span-2 sm:block lg:col-span-1 lg:col-start-5 lg:row-start-1">
          <PublishCard />
        </div>
      </div>
    </section>
  );
}
