'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowUpDown,
  Bookmark,
  LayoutGrid,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { HandNote, Illustration, SectionEyebrow, focusRing } from '@/components/home/home-ui';
import { publicationChipClassName } from '@/components/tags/PublicationTags';
import { Button, EmptyState, ErrorState, LoadingState, PageTitle } from '@/components/ui/shadcn';
import { cn } from '@/components/ui/shadcn/utils';
import { loginHrefForReturnPath } from '@/lib/auth-return-path';
import {
  intents,
  listNotices,
  modalities,
  tutoringIntent,
  type Notice,
} from '@/lib/classifieds-client';
import { useClassifiedSubjects } from '@/lib/use-classified-subjects';
import { useFacultyOptions } from '@/lib/use-faculty-options';
import { useAuthStore } from '@/stores/authStore';
import { useUbicacionStore } from '@/stores/ubicacionStore';
import { CatalogFeedback } from './CatalogFeedback';
import { FilterSearch } from './FilterSearch';
import {
  CompactNoticeCard,
  HelpBand,
  JoinAsTutorCard,
  SafetyPanel,
  TutorCard,
  TutoringGuide,
  categoryChips,
  primaryAction,
  secondaryAction,
  tutoringChips,
} from './listing-parts';

const control = cn(
  'min-h-11 w-full rounded-[10px] border-[1.5px] border-foreground bg-card px-3 font-sans text-sm font-semibold text-foreground',
  focusRing,
);
const fieldLabel =
  'font-sans text-sm font-extrabold uppercase leading-5 tracking-[0.08em] text-secondary-foreground';
const tabs = [
  ['', 'Todo'],
  ['items', 'Compra y venta'],
  ['tutoring', 'Tutorías'],
];
const FORM_ID = 'classifieds-filters';
const MAX_PRICE = 2_147_483_647;
const DECIMAL_NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
const PUBLISH_PATH = '/clasificados/nuevo';
const MY_NOTICES_PATH = '/profile/me#mis-envios';
const noticeFilterKeys = [
  'q',
  'category',
  'intent',
  'tag',
  'facultyId',
  'subjectId',
  'modality',
  'availability',
  'maxPrice',
];
const href = (params: URLSearchParams) =>
  params.size ? `/clasificados?${params}` : '/clasificados';

function normalizeMaxPrice(value: string) {
  const trimmed = value.trim();
  if (!DECIMAL_NUMBER.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > MAX_PRICE) return null;
  return String(parsed);
}

function CatalogFilter({
  label,
  name,
  initialValue,
  options,
  selectedLabel,
  catalog,
  status,
  retry,
}: {
  label: string;
  name: string;
  initialValue: string;
  options: { id: string; label: string }[];
  selectedLabel: string;
  catalog: 'facultades' | 'materias';
  status: 'loading' | 'failed' | 'ready';
  retry?: () => void;
}) {
  const id = `classifieds-${name}`;

  return (
    <div className="grid content-start gap-1.5">
      <label className={fieldLabel} htmlFor={id}>
        {label}
      </label>
      <FilterSearch
        describedBy={`${id}-feedback`}
        className={control}
        id={id}
        initialValue={initialValue}
        name={name}
        options={options}
        selectedLabel={selectedLabel}
      />
      <div className="min-h-5 [&_[role=status]]:py-0" id={`${id}-feedback`}>
        <CatalogFeedback catalog={catalog} status={status} retry={retry} />
      </div>
    </div>
  );
}

/** A bar chip or tab that sets one URL parameter. */
function BarLink({
  active,
  children,
  href: target,
  tone = 'chip',
}: {
  active: boolean;
  children: React.ReactNode;
  href: string;
  tone?: 'tab' | 'chip';
}) {
  return (
    <Link
      aria-current={active ? 'true' : undefined}
      className={cn(
        'inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-[10px] border-[1.5px] px-3.5 font-sans text-sm font-bold transition-colors',
        active
          ? 'border-foreground bg-primary text-primary-foreground'
          : tone === 'tab'
            ? 'border-line bg-card text-foreground hover:border-foreground'
            : 'border-transparent bg-transparent text-foreground hover:bg-secondary',
        focusRing,
      )}
      href={target}
    >
      {children}
    </Link>
  );
}

export function ClassifiedsListing() {
  const params = useSearchParams();
  const router = useRouter();
  const viewer = useAuthStore((state) => state.user?.id);
  const authLoading = useAuthStore((state) => state.isLoading);
  const locationReady = useUbicacionStore((state) => state.ready);
  const preferredFacultyId = useUbicacionStore((state) => state.ubicacion?.facultyId);
  const { faculties, facultyStatus, retryFaculties } = useFacultyOptions();
  const query = params.toString();
  const tab = params.get('tab') ?? '';
  const hasNoticeFilters = noticeFilterKeys.some((name) => params.has(name));
  const clearFiltersHref = href(new URLSearchParams(tab ? { tab } : {}));
  const tutoring = tab === 'tutoring';
  const { subjects, subjectStatus, retrySubjects } = useClassifiedSubjects(tutoring);
  const saved = params.get('saved') === 'true';
  const [attempt, setAttempt] = useState(0);
  const [filterDisclosure, setFilterDisclosure] = useState<{ query: string; open: boolean }>();
  const key = JSON.stringify([viewer, preferredFacultyId, query, attempt]);
  const [result, setResult] = useState<
    | { key: string; status: 'ready'; items: Notice[]; nextOffset: number | null }
    | { key: string; status: 'failed' }
    | null
  >(null);
  const currentResult = result?.key === key ? result : null;
  const retryNotices = () => setAttempt((count) => count + 1);

  useEffect(() => {
    if (authLoading || !locationReady || (saved && !viewer)) return;
    let active = true;
    const request = new URLSearchParams(query);
    const maxPrice = request.get('maxPrice');
    if (maxPrice !== null) {
      const normalized = normalizeMaxPrice(maxPrice);
      if (normalized !== null) request.set('maxPrice', normalized);
    }
    if (preferredFacultyId) request.set('preferredFacultyId', preferredFacultyId);
    void listNotices(request)
      .then((page) => {
        if (active) setResult({ key, status: 'ready', ...page });
      })
      .catch(() => {
        if (active) setResult({ key, status: 'failed' });
      });
    return () => {
      active = false;
    };
  }, [authLoading, key, locationReady, preferredFacultyId, query, saved, viewer]);

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams();
    if (tab) next.set('tab', tab);
    if (saved) next.set('saved', 'true');
    for (const [name, value] of new FormData(event.currentTarget)) {
      if (typeof value !== 'string') continue;
      const trimmed = value.trim();
      if (!trimmed) continue;
      next.set(name, name === 'maxPrice' ? (normalizeMaxPrice(trimmed) ?? trimmed) : trimmed);
    }
    if (
      currentResult?.status === 'failed' &&
      next.size === params.size &&
      Array.from(next).every(([name, value]) => params.get(name) === value)
    ) {
      retryNotices();
      return;
    }
    router.push(href(next));
  }

  /** The current URL with one filter changed and pagination restarted. */
  const withFilter = (name: string, value: string) => {
    const next = new URLSearchParams(query);
    next.delete('offset');
    if (value) next.set(name, value);
    else next.delete(name);
    return href(next);
  };
  const switchSaved = new URLSearchParams(query);
  switchSaved.delete('offset');
  if (saved) switchSaved.delete('saved');
  else switchSaved.set('saved', 'true');
  const offset = Number(params.get('offset') ?? 0);
  const pagination = (at: number) => {
    const next = new URLSearchParams(query);
    if (at > 0) next.set('offset', String(at));
    else next.delete('offset');
    return href(next);
  };
  const options = (entries: Record<string, string>) =>
    Object.entries(entries).map(([value, label]) => (
      <option key={value} value={value}>
        {label}
      </option>
    ));
  const category = params.get('category') ?? '';
  const tag = params.get('tag') ?? '';
  const rawMaxPrice = params.get('maxPrice') ?? '';
  const maxPriceValue = normalizeMaxPrice(rawMaxPrice) ?? rawMaxPrice;
  const facultyId = params.get('facultyId') ?? '';
  const facultyLabel = faculties.find(({ id }) => id === facultyId)?.label;
  const activeChips = [
    { name: 'tag', label: tag ? `#${tag}` : '' },
    {
      name: 'facultyId',
      label: facultyId ? `Facultad${facultyLabel ? `: ${facultyLabel}` : ''}` : '',
    },
  ].filter(({ label }) => label);
  const intent = params.get('intent') ?? '';
  const rowFilters = [
    'tag',
    'facultyId',
    'maxPrice',
    ...(tutoring ? ['subjectId', 'modality', 'availability'] : ['intent']),
  ];
  const rowActive = rowFilters.some((name) => params.get(name));
  const filtersOpen = filterDisclosure?.query === query ? filterDisclosure.open : rowActive;
  const publishHref = viewer ? PUBLISH_PATH : loginHrefForReturnPath(PUBLISH_PATH);
  const myNoticesHref = viewer ? MY_NOTICES_PATH : loginHrefForReturnPath('/profile/me');
  const heading = saved
    ? 'Tus guardados'
    : tutoring
      ? 'Tutorías entre estudiantes'
      : 'Publicaciones recientes';
  const items = currentResult?.status === 'ready' ? currentResult.items : [];

  return (
    <main className="pb-28 lg:pb-14">
      <section aria-labelledby="classifieds-title" className="page-container relative pt-6 sm:pt-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-16 top-0 hidden w-[680px] xl:block"
        >
          <Illustration className="h-auto w-full" name="heroClasificados" preload sizes="680px" />
        </div>
        <HandNote className="absolute left-[640px] top-4 hidden w-28 -rotate-[4deg] text-[1.1875rem] xl:block">
          entre estudiantes ♥
        </HandNote>
        <HandNote className="absolute right-4 top-10 hidden w-24 text-left text-lg leading-[1.25] xl:block">
          {'> compartir'}
          <br />
          {'> reutilizar'}
          <br />
          {'> ahorrar'}
        </HandNote>
        <div className="relative xl:w-[600px]">
          <SectionEyebrow className="hidden sm:inline-flex">
            Cosas y ayuda entre estudiantes
          </SectionEyebrow>
          <PageTitle
            accent={
              <span className="hidden sm:inline">
                más cerca <br />
                de lo que pensás
              </span>
            }
            className="mt-3.5 text-balance text-[2.5rem] sm:text-[3.25rem] xl:text-[3.625rem]"
            id="classifieds-title"
            lead={
              <>
                <span className="sm:hidden">Clasificados</span>
                <span className="hidden sm:inline">
                  Lo que necesitás <br />
                  puede estar
                </span>
              </>
            }
          />
          <p className="mt-3 font-sans text-base font-medium text-secondary-foreground sm:mt-[18px] sm:text-[1.0625rem]">
            Comprá, vendé o conseguí tutorías entre estudiantes.
          </p>
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none mt-4 flex justify-center xl:hidden"
          data-slot="mobile-discovery-hero"
        >
          <Illustration
            className="h-28 w-auto max-w-full object-contain"
            name="heroClasificados"
            preload
            sizes="239px"
          />
        </div>
        <div className="relative mt-5 flex flex-col gap-3.5 sm:mt-[26px] xl:flex-row xl:items-center">
          <div className="hidden flex-wrap gap-3.5 sm:flex">
            <Link className={primaryAction} href={publishHref}>
              <Plus aria-hidden="true" className="size-4" strokeWidth={2.4} />
              Publicar algo
            </Link>
            <Link className={secondaryAction} href={myNoticesHref}>
              Ver mis publicaciones
            </Link>
          </div>
          <div className="relative xl:ml-auto xl:w-[620px]" role="search">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-secondary-foreground"
              strokeWidth={2.1}
            />
            <input
              aria-label="Buscar avisos"
              className="min-h-[54px] w-full rounded-[13px] border-2 border-foreground bg-card pl-12 pr-[104px] font-sans text-[0.9375rem] font-medium text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring sm:pr-[112px]"
              defaultValue={params.get('q') ?? ''}
              form={FORM_ID}
              key={query}
              maxLength={120}
              name="q"
              placeholder="Buscá libros, calculadoras, tutorías…"
              type="search"
            />
            <button
              className={cn(
                'absolute bottom-[5px] right-[5px] top-[5px] rounded-[9px] bg-primary px-5 font-sans text-sm font-bold text-primary-foreground hover:bg-link sm:px-6',
                focusRing,
              )}
              form={FORM_ID}
              type="submit"
            >
              Buscar
            </button>
          </div>
        </div>
      </section>

      <section aria-label="Filtros de avisos" className="page-container mt-5 sm:mt-6">
        <div className="rounded-[14px] border-[1.5px] border-foreground bg-card p-2.5 sm:px-3">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-2.5">
            <nav aria-label="Vistas de Clasificados" className="grid grid-cols-3 gap-1.5 lg:flex">
              {tabs.map(([value, label]) => {
                const next = new URLSearchParams();
                if (value) next.set('tab', value);
                if (saved) next.set('saved', 'true');
                if (tag) next.set('tag', tag);
                return (
                  <BarLink active={tab === value} href={href(next)} key={label} tone="tab">
                    <span className="mx-auto whitespace-normal text-center leading-tight lg:mx-0 lg:whitespace-nowrap">
                      {label}
                    </span>
                  </BarLink>
                );
              })}
            </nav>
            <span aria-hidden="true" className="hidden h-7 w-px bg-line lg:block" />
            <nav
              aria-label={tutoring ? 'Tipo de tutoría' : 'Categorías'}
              className="-mx-2.5 flex min-w-0 gap-1 overflow-x-auto px-2.5 lg:mx-0 lg:px-0"
            >
              <BarLink
                active={tutoring ? !intent : !category}
                href={withFilter(tutoring ? 'intent' : 'category', '')}
              >
                <LayoutGrid aria-hidden="true" className="size-4" strokeWidth={2} />
                Todas
              </BarLink>
              {(tutoring ? tutoringChips : categoryChips).map(({ value, label, Icon }) => (
                <BarLink
                  active={(tutoring ? intent : category) === value}
                  href={withFilter(tutoring ? 'intent' : 'category', value)}
                  key={value}
                >
                  <Icon aria-hidden="true" className="size-4 text-link" strokeWidth={2} />
                  {label}
                </BarLink>
              ))}
            </nav>
            <Button
              aria-controls={FORM_ID}
              aria-expanded={filtersOpen}
              className="self-start whitespace-nowrap rounded-[10px] lg:ml-auto lg:self-center"
              onClick={() => setFilterDisclosure({ query, open: !filtersOpen })}
              size="sm"
              type="button"
              variant="outline"
            >
              <SlidersHorizontal aria-hidden="true" className="size-4" strokeWidth={2} />
              {filtersOpen ? 'Ocultar filtros' : 'Mostrar filtros'}
            </Button>
          </div>
          {!tutoring && activeChips.length > 0 ? (
            <ul aria-label="Filtros activos" className="mt-2 flex min-w-0 flex-wrap gap-1.5 px-1">
              {activeChips.map(({ name, label }) => (
                <li className="min-w-0 max-w-full" key={name}>
                  <Link
                    aria-label={`Quitar ${name === 'facultyId' ? label.replace(/^Facultad/, 'facultad') : label}`}
                    className={cn(
                      publicationChipClassName,
                      'min-h-9 hover:border-link hover:text-link',
                      focusRing,
                    )}
                    href={withFilter(name, '')}
                  >
                    <span className="[overflow-wrap:anywhere]">{label}</span>
                    <X aria-hidden="true" className="size-3.5 shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
          <form
            className={cn(
              'mt-2.5 items-start gap-3 border-t-[1.5px] border-dashed border-line px-1 pb-1 pt-3 sm:grid-cols-2',
              tutoring
                ? 'lg:grid-cols-3 xl:grid-cols-[repeat(6,minmax(0,1fr))_auto]'
                : 'lg:grid-cols-[repeat(2,minmax(0,1fr))_auto]',
              filtersOpen && 'grid',
            )}
            hidden={!filtersOpen}
            id={FORM_ID}
            key={query}
            onSubmit={filter}
          >
            {tutoring ? (
              <>
                <div className="grid content-start gap-1.5">
                  <label className={fieldLabel} htmlFor="classifieds-tag">
                    Etiqueta
                  </label>
                  <FilterSearch
                    className={control}
                    id="classifieds-tag"
                    initialValue={tag}
                    name="tag"
                    selectedLabel={`#${tag}`}
                    tags
                  />
                </div>
                <CatalogFilter
                  label="Facultad"
                  name="facultyId"
                  initialValue={facultyId}
                  options={faculties}
                  selectedLabel="Facultad seleccionada"
                  catalog="facultades"
                  status={facultyStatus}
                  retry={retryFaculties}
                />
              </>
            ) : (
              <>
                <input name="tag" type="hidden" value={tag} />
                <input name="facultyId" type="hidden" value={facultyId} />
              </>
            )}
            {tutoring ? (
              <input name="intent" type="hidden" value={intent} />
            ) : (
              <div className="grid content-start gap-1.5">
                <label className={fieldLabel} htmlFor="classifieds-intent">
                  Intención
                </label>
                <select
                  className={control}
                  defaultValue={intent}
                  id="classifieds-intent"
                  name="intent"
                >
                  <option value="">Todas</option>
                  {options(
                    Object.fromEntries(
                      Object.entries(intents).filter(
                        ([value]) => !tab || !tutoringIntent(value as keyof typeof intents),
                      ),
                    ),
                  )}
                </select>
              </div>
            )}
            {!tutoring ? <input name="category" type="hidden" value={category} /> : null}
            {tutoring ? (
              <>
                <CatalogFilter
                  label="Materia"
                  name="subjectId"
                  initialValue={params.get('subjectId') ?? ''}
                  options={subjects.map(({ id, name, code }) => ({
                    id,
                    label: code ? `${name} · ${code}` : name,
                  }))}
                  selectedLabel="Materia seleccionada"
                  catalog="materias"
                  status={subjectStatus}
                  retry={retrySubjects}
                />
                <div className="grid content-start gap-1.5">
                  <label className={fieldLabel} htmlFor="classifieds-modality">
                    Modalidad
                  </label>
                  <select
                    className={control}
                    defaultValue={params.get('modality') ?? ''}
                    id="classifieds-modality"
                    name="modality"
                  >
                    <option value="">Todas</option>
                    {options(modalities)}
                  </select>
                </div>
                <div className="grid content-start gap-1.5">
                  <label className={fieldLabel} htmlFor="classifieds-availability">
                    Disponibilidad
                  </label>
                  <select
                    className={control}
                    defaultValue={params.get('availability') ?? ''}
                    id="classifieds-availability"
                    name="availability"
                  >
                    <option value="">Cualquiera</option>
                    <option value="specified">Con horarios indicados</option>
                  </select>
                </div>
              </>
            ) : null}
            <div className="grid content-start gap-1.5">
              <label className={fieldLabel} htmlFor="classifieds-max-price">
                Precio máximo
              </label>
              <input
                className={control}
                defaultValue={maxPriceValue}
                id="classifieds-max-price"
                inputMode="numeric"
                max={MAX_PRICE}
                min="0"
                name="maxPrice"
                placeholder="Sin límite"
                type="number"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-1 lg:pt-[26px]">
              <Button className="min-h-11" type="submit">
                Aplicar filtros
              </Button>
              {rowActive ? (
                <Link
                  className={cn(
                    'inline-flex min-h-11 items-center justify-center rounded-sm px-2 font-sans text-sm font-bold text-link hover:underline',
                    focusRing,
                  )}
                  href={href(
                    new URLSearchParams(
                      [...params].filter(
                        ([name]) => !rowFilters.includes(name) && name !== 'offset',
                      ),
                    ),
                  )}
                >
                  Limpiar filtros
                </Link>
              ) : null}
            </div>
          </form>
        </div>
      </section>

      <section
        aria-labelledby="classifieds-results"
        className="page-container relative mt-7 grid gap-x-7 gap-y-4 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_344px]"
      >
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 lg:col-span-2">
          <div className="flex items-center gap-4">
            <h2
              className="text-balance font-sans text-[1.375rem] font-extrabold tracking-[-0.035em] text-foreground sm:text-[1.8125rem]"
              id="classifieds-results"
            >
              {heading}
            </h2>
            <HandNote className="hidden -rotate-3 text-left text-xl sm:block">
              {tutoring ? 'aprender también es compartir →' : 'recién publicado →'}
            </HandNote>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border-[1.5px] border-line bg-card px-3 font-sans text-sm font-semibold text-secondary-foreground">
              <ArrowUpDown aria-hidden="true" className="size-4" strokeWidth={2} />
              Más recientes
            </p>
            <Link
              aria-current={saved ? 'true' : undefined}
              className={cn(
                'inline-flex min-h-11 items-center gap-2 rounded-[10px] border-[1.5px] border-foreground px-3.5 font-sans text-sm font-bold',
                saved
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-card text-foreground hover:bg-secondary',
                focusRing,
              )}
              href={saved || viewer ? href(switchSaved) : loginHrefForReturnPath(href(switchSaved))}
            >
              <Bookmark aria-hidden="true" className="size-4" strokeWidth={2} />
              {saved ? 'Ver todos los avisos' : 'Guardados'}
            </Link>
          </div>
        </div>

        <div className="grid content-start gap-4">
          {!authLoading && saved && !viewer ? (
            <EmptyState
              illustration="empty"
              context="MIS GUARDADOS"
              action={
                <Link
                  className={primaryAction}
                  href={loginHrefForReturnPath(href(new URLSearchParams(query)))}
                >
                  Ingresá para ver tus guardados
                </Link>
              }
              description="Tus avisos guardados son privados: solo los ves con tu sesión."
              heading="Guardados"
            />
          ) : !currentResult ? (
            <LoadingState heading="Cargando avisos…" />
          ) : currentResult.status === 'failed' ? (
            <ErrorState
              action={
                <Button onClick={retryNotices} type="button">
                  Volver a cargar avisos
                </Button>
              }
              heading="No pudimos cargar los avisos."
            />
          ) : (
            <>
              {items.length ? (
                <ul className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3" role="list">
                  {items.map((notice) => (
                    <li key={notice.id}>
                      {tutoring ? (
                        <TutorCard notice={notice} />
                      ) : (
                        <CompactNoticeCard notice={notice} />
                      )}
                    </li>
                  ))}
                  {tutoring && !saved ? (
                    <li className="hidden sm:block">
                      <JoinAsTutorCard publishHref={publishHref} />
                    </li>
                  ) : null}
                </ul>
              ) : (
                <EmptyState
                  illustration="classifieds"
                  context={
                    saved
                      ? 'MIS GUARDADOS'
                      : hasNoticeFilters
                        ? 'CLASIFICADOS · CON FILTROS'
                        : 'CLASIFICADOS'
                  }
                  action={
                    <div className="flex flex-wrap justify-center gap-3">
                      <Link
                        className={primaryAction}
                        href={
                          saved
                            ? '/clasificados'
                            : hasNoticeFilters
                              ? clearFiltersHref
                              : publishHref
                        }
                      >
                        {saved
                          ? 'Explorar avisos'
                          : hasNoticeFilters
                            ? 'Quitar filtros'
                            : 'Publicar algo'}
                      </Link>
                      {hasNoticeFilters || saved ? (
                        <Button asChild variant="outline">
                          <Link href={publishHref}>Publicar algo</Link>
                        </Button>
                      ) : null}
                    </div>
                  }
                  description="Probá con otra categoría o publicá lo que estás buscando."
                  heading="No hay avisos con estos filtros."
                />
              )}
              {offset > 0 || currentResult.nextOffset !== null ? (
                <nav aria-label="Páginas de avisos" className="flex gap-2">
                  {offset > 0 ? (
                    <Link className={secondaryAction} href={pagination(Math.max(0, offset - 24))}>
                      Anterior
                    </Link>
                  ) : null}
                  {currentResult.nextOffset !== null ? (
                    <Link className={secondaryAction} href={pagination(currentResult.nextOffset)}>
                      Siguiente
                    </Link>
                  ) : null}
                </nav>
              ) : null}
            </>
          )}
        </div>

        <div className="relative">{tutoring ? <TutoringGuide /> : <SafetyPanel />}</div>
      </section>

      <div className="page-container mt-7">
        <HelpBand publishHref={publishHref} tutoring={tutoring} />
      </div>

      {/* The phone shortcut only over a list: error, empty and sign-in states carry their own action. */}
      {items.length && !filtersOpen ? (
        <Link
          className={cn(
            'fixed bottom-[84px] right-4 z-30 inline-flex min-h-12 items-center gap-2 rounded-full border-[1.5px] border-foreground bg-primary px-5 font-sans text-[0.9375rem] font-bold text-primary-foreground shadow-[3px_3px_0_var(--foreground)] sm:hidden',
            focusRing,
          )}
          href={publishHref}
        >
          <Plus aria-hidden="true" className="size-4" strokeWidth={2.6} />
          Publicar
        </Link>
      ) : null}
    </main>
  );
}
