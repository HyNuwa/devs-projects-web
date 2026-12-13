'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  CalendarDays,
  FileText,
  Layers,
  MessageSquare,
  Search,
  Tag,
  Upload,
} from 'lucide-react';
import {
  type FormEvent,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { PageTitle } from '@/components/ui/shadcn/page-title';
import { Illustration, focusRing } from '@/components/home/home-ui';
import { cn } from '@/components/ui/shadcn/utils';
import {
  MatchingSubjectCard,
  QueryHighlight,
  RelatedExperiences,
  SearchResourceRow,
} from './search-parts';

import { Button } from '@/components/ui/shadcn/button';
import { FilterSheet, FilterSheetFieldSet } from '@/components/ui/shadcn/filter-sheet';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/shadcn/state';
import { Input } from '@/components/ui/shadcn/input';
import { ProfessorFilter } from './ProfessorFilter';
import { CompactMaterialFilters, compactProfessorFilterId } from './CompactMaterialFilters';
import { MaterialPreviewDialog } from './MaterialPreviewDialog';
import { eventSuggestionDetail, eventSuggestionHref } from '@/components/events/event-search';
import { api } from '@/lib/api';
import { intents, noticePath } from '@/lib/classifieds-client';
import { getData } from '@/lib/apiHelpers';
import { getGroupedSuggestions, getMaterialDiscovery } from '@/lib/discovery-client';
import { resourceTypeLabel, resourceTypeOptions } from '@/lib/presentation-labels';
import {
  FACULTAD_TODAS,
  parseMaterialSearchState,
  serializeMaterialSearchState,
  toMaterialSearchHref,
  type MaterialSearchState,
} from '@/lib/material-search-state';
import { getInstitutions } from '@/lib/study-plans-client';
import { useUbicacionStore } from '@/stores/ubicacionStore';
import type { DiscoverySubjectSuggestion, GroupedDiscoverySuggestions } from '@/types/discovery';
import type { Material, MaterialResourceType, Paginated } from '@/types/material';
import type { Subject } from '@/types/subject';

const pageSize = 10;

type SearchRequestState =
  | { status: 'loading' }
  | {
      status: 'ready';
      state: MaterialSearchState;
      suggestions: GroupedDiscoverySuggestions;
      suggestionsStatus: 'ready' | 'error';
      strongSubject: DiscoverySubjectSuggestion | null;
      results: Paginated<Material>;
    }
  | { status: 'error'; state: MaterialSearchState };

type SuggestionsCache = { key: string; suggestions: GroupedDiscoverySuggestions };

type FilterOptionsState =
  { status: 'loading' } | { status: 'ready'; subjects: Subject[] } | { status: 'error' };

type FilterDraft = Pick<
  MaterialSearchState,
  'subjectId' | 'resourceType' | 'academicYear' | 'professorId'
>;

const emptyFilterDraft: FilterDraft = {
  subjectId: undefined,
  resourceType: undefined,
  academicYear: undefined,
  professorId: undefined,
};

const filterControlClassName =
  'min-h-11 w-full rounded-[10px] border-[1.5px] border-foreground bg-card px-3 font-sans text-sm text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

function filterDraftFrom(state: MaterialSearchState): FilterDraft {
  return {
    subjectId: state.subjectId,
    resourceType: state.resourceType,
    academicYear: state.academicYear,
    professorId: state.professorId,
  };
}

function FilterFields({
  draft,
  idPrefix,
  onChange,
  options,
}: {
  draft: FilterDraft;
  idPrefix: string;
  onChange: (next: FilterDraft) => void;
  options: FilterOptionsState;
}) {
  const subjects = options.status === 'ready' ? options.subjects : [];
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <label className="grid gap-2 text-sm font-bold text-foreground" htmlFor={`${idPrefix}-type`}>
        Tipo de recurso
        <select
          className={filterControlClassName}
          id={`${idPrefix}-type`}
          onChange={(event) =>
            onChange({
              ...draft,
              resourceType: (event.target.value || undefined) as MaterialResourceType | undefined,
            })
          }
          value={draft.resourceType ?? ''}
        >
          <option value="">Todos los tipos</option>
          {resourceTypeOptions.map(({ label, value }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label
        className="grid gap-2 text-sm font-bold text-foreground"
        htmlFor={`${idPrefix}-subject`}
      >
        Materia
        <select
          className={filterControlClassName}
          id={`${idPrefix}-subject`}
          onChange={(event) => onChange({ ...draft, subjectId: event.target.value || undefined })}
          value={draft.subjectId ?? ''}
        >
          <option value="">Todas las materias</option>
          {subjects.map((subject) => (
            <option key={subject.id} value={subject.id}>
              {subject.name}
              {subject.code ? ` · ${subject.code}` : ''}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-2 text-sm font-bold text-foreground" htmlFor={`${idPrefix}-year`}>
        Ciclo lectivo
        <Input
          id={`${idPrefix}-year`}
          min="1900"
          onChange={(event) => {
            const value = event.target.value === '' ? undefined : Number(event.target.value);
            onChange({ ...draft, academicYear: Number.isInteger(value) ? value : undefined });
          }}
          placeholder="Ej. 2026"
          type="number"
          value={draft.academicYear ?? ''}
        />
      </label>
      <div className="grid content-start gap-2 text-sm font-bold text-foreground">
        <label htmlFor={`${idPrefix}-professor`}>Profesor/a</label>
        <ProfessorFilter
          className={filterControlClassName}
          id={`${idPrefix}-professor`}
          onChange={(professorId) => onChange({ ...draft, professorId })}
          value={draft.professorId}
        />
      </div>
    </div>
  );
}

function normalizeComparableText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('es-AR')
    .trim()
    .replace(/\s+/g, ' ');
}

function findExactSubjectMatch(
  query: string,
  suggestions: GroupedDiscoverySuggestions,
): DiscoverySubjectSuggestion | null {
  const normalizedQuery = normalizeComparableText(query);

  if (!normalizedQuery) {
    return null;
  }

  return (
    suggestions.subjects.find((subject) => {
      const nameMatches = normalizeComparableText(subject.name) === normalizedQuery;
      const codeMatches = subject.code
        ? normalizeComparableText(subject.code) === normalizedQuery
        : false;

      return nameMatches || codeMatches;
    }) ?? null
  );
}

function materialQueryFor(
  state: MaterialSearchState,
  strongSubject: DiscoverySubjectSuggestion | null,
) {
  const subjectId =
    state.scope === 'all' ? state.subjectId : (strongSubject?.id ?? state.subjectId);
  const search = strongSubject && state.scope !== 'all' ? undefined : state.q || undefined;

  const facultyId = facultyOf(state);
  return {
    ...(subjectId ? { subjectId } : {}),
    ...(facultyId ? { facultyId } : {}),
    ...(search ? { search } : {}),
    ...(state.resourceType ? { resourceType: state.resourceType } : {}),
    ...(state.academicYear ? { academicYear: state.academicYear } : {}),
    ...(state.professorId ? { professorId: state.professorId } : {}),
    sort: state.sort,
    page: state.page,
    limit: pageSize,
  };
}

/** The facultad the search is limited to, if any. */
function facultyOf(state: MaterialSearchState) {
  return state.facultad && state.facultad !== FACULTAD_TODAS ? state.facultad : undefined;
}

function hasActiveFilters(state: MaterialSearchState): boolean {
  return Boolean(state.resourceType || state.subjectId || state.academicYear || state.professorId);
}

function PartialContextNotice({
  filterOptionsUnavailable,
  onRetryFilterOptions,
  onRetrySearch,
  suggestionsUnavailable,
}: {
  filterOptionsUnavailable: boolean;
  onRetryFilterOptions: () => void;
  onRetrySearch: () => void;
  suggestionsUnavailable: boolean;
}) {
  if (!filterOptionsUnavailable && !suggestionsUnavailable) {
    return null;
  }

  return (
    <section
      aria-live="polite"
      className="mt-6 flex flex-col gap-3 rounded-2xl border border-border bg-secondary/55 p-5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div>
        <h2 className="font-sans text-xl font-bold text-foreground">Contexto parcial</h2>
        <p className="mt-1 text-sm text-secondary-foreground">
          {suggestionsUnavailable
            ? 'No pudimos cargar las coincidencias de materias. Los recursos publicados siguen disponibles.'
            : 'No pudimos cargar algunas opciones de filtro. Tu consulta y filtros actuales se conservaron.'}
        </p>
      </div>
      <Button
        onClick={suggestionsUnavailable ? onRetrySearch : onRetryFilterOptions}
        size="sm"
        variant="outline"
      >
        Reintentar
      </Button>
    </section>
  );
}

function SearchContent({
  rawQuery,
  state,
  selectedFileId,
  onCompactProfessorClear,
}: {
  rawQuery: string;
  state: MaterialSearchState;
  selectedFileId?: string;
  onCompactProfessorClear: (href: string) => void;
}) {
  const router = useRouter();
  const [group, setGroup] = useState('all');
  const [queryInput, setQueryInput] = useState(state.q);
  const [loadedSearch, setLoadedSearch] = useState<SearchRequestState>({ status: 'loading' });
  const suggestionsCache = useRef<SuggestionsCache | null>(null);
  const [draftFilters, setDraftFilters] = useState<FilterDraft>(() => filterDraftFrom(state));
  const [filterOptions, setFilterOptions] = useState<FilterOptionsState>({ status: 'loading' });
  const [searchRetryKey, setSearchRetryKey] = useState(0);
  const [filterOptionsRetryKey, setFilterOptionsRetryKey] = useState(0);
  // A new sort or page keeps this mounted; results loaded for the previous one are stale.
  const requestState: SearchRequestState =
    loadedSearch.status !== 'loading' && loadedSearch.state !== state
      ? { status: 'loading' }
      : loadedSearch;
  const selectedMaterial =
    requestState.status === 'ready'
      ? requestState.results.data.find((material) => material.id === selectedFileId)
      : undefined;
  const previewHref = (fileId: string) => {
    const params = serializeMaterialSearchState(state);
    params.set('archivo', fileId);
    return `/buscar?${params.toString()}`;
  };
  const replacePage = useEffectEvent((page: number) => {
    const params = new URLSearchParams(rawQuery);
    if (page === 1) params.delete('page');
    else params.set('page', String(page));
    const query = params.toString();
    router.replace(query ? `/buscar?${query}` : '/buscar', { scroll: false });
  });

  useEffect(() => {
    let current = true;
    void api
      .get<Subject[]>('/subjects')
      .then((subjects) => {
        if (current) setFilterOptions({ status: 'ready', subjects: getData(subjects) });
      })
      .catch(() => {
        if (current) setFilterOptions({ status: 'error' });
      });
    return () => {
      current = false;
    };
  }, [filterOptionsRetryKey]);

  useEffect(() => {
    let isCurrentRequest = true;

    async function loadSearch() {
      let suggestions: GroupedDiscoverySuggestions = { subjects: [], materials: [] };
      let suggestionsStatus: 'ready' | 'error' = 'ready';

      const facultyId = facultyOf(state);
      const suggestionsKey = JSON.stringify([state.q, facultyId]);
      if (suggestionsCache.current?.key === suggestionsKey) {
        suggestions = suggestionsCache.current.suggestions;
      } else if (state.q) {
        try {
          suggestions = await getGroupedSuggestions({
            q: state.q,
            limit: 10,
            ...(facultyId ? { facultyId } : {}),
          });
          suggestionsCache.current = { key: suggestionsKey, suggestions };
        } catch {
          suggestionsStatus = 'error';
        }
      }

      const strongSubject =
        suggestionsStatus === 'ready' && state.scope !== 'all'
          ? findExactSubjectMatch(state.q, suggestions)
          : null;

      try {
        const results = await getMaterialDiscovery(materialQueryFor(state, strongSubject));

        if (isCurrentRequest) {
          const { total, totalPages } = results.meta;
          if (total > 0 && state.page > totalPages) {
            replacePage(totalPages);
            return;
          }

          setLoadedSearch({
            status: 'ready',
            state,
            suggestions,
            suggestionsStatus,
            strongSubject,
            results,
          });
        }
      } catch {
        if (isCurrentRequest) {
          setLoadedSearch({ status: 'error', state });
        }
      }
    }

    void loadSearch();

    return () => {
      isCurrentRequest = false;
    };
  }, [state, searchRetryKey]);

  const updateSearch = (nextState: MaterialSearchState) => {
    router.push(toMaterialSearchHref(nextState));
  };
  const applyFilters = () => updateSearch({ ...state, ...draftFilters, page: 1 });
  const clearDraftFilters = () => setDraftFilters(emptyFilterDraft);
  const clearFilter = (key: keyof FilterDraft) =>
    updateSearch({ ...state, [key]: undefined, page: 1 });
  const retrySearch = () => {
    setLoadedSearch({ status: 'loading' });
    setSearchRetryKey((value) => value + 1);
  };
  const retryFilterOptions = () => {
    setFilterOptions({ status: 'loading' });
    setFilterOptionsRetryKey((value) => value + 1);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const q = queryInput.trim();

    updateSearch({
      ...state,
      q,
      subjectId: undefined,
      scope: undefined,
      page: 1,
    });
  };

  const allSubjectsHref = toMaterialSearchHref({
    ...state,
    subjectId: undefined,
    scope: 'all',
    page: 1,
  });

  const resultTotal = requestState.status === 'ready' ? requestState.results.meta.total : null;
  const strongSubject = requestState.status === 'ready' ? requestState.strongSubject : null;
  const filtersAreActive = hasActiveFilters(state);

  const ready = requestState.status === 'ready' ? requestState : null;
  const subjects = ready?.suggestions.subjects ?? [];
  const events = ready?.suggestions.events ?? [];
  const notices = ready?.suggestions.classifieds ?? [];
  const relatedSubjectIds = (strongSubject ? [strongSubject] : subjects).map(
    (subject) => subject.id,
  );
  const show = (name: string) => group === 'all' || group === name;
  const selectedIndex = ready?.results.data.findIndex((item) => item.id === selectedFileId) ?? -1;
  const adjacent = (offset: number) => {
    const item = selectedIndex >= 0 ? ready?.results.data[selectedIndex + offset] : undefined;
    return item
      ? {
          title: item.title,
          onSelect: () => router.replace(previewHref(item.id), { scroll: false }),
        }
      : null;
  };
  const groups = [
    { id: 'all', label: 'Todo', icon: Layers },
    { id: 'materials', label: 'Materiales', icon: FileText, count: resultTotal },
    {
      id: 'subjects',
      label: 'Materias',
      icon: BookOpenText,
      count: ready ? (strongSubject ? 1 : subjects.length) : null,
    },
    ...(relatedSubjectIds.length
      ? [{ id: 'experiences', label: 'Experiencias', icon: MessageSquare }]
      : []),
    ...(events.length
      ? [{ id: 'events', label: 'Eventos', icon: CalendarDays, count: events.length }]
      : []),
    ...(notices.length
      ? [{ id: 'classifieds', label: 'Clasificados', icon: Tag, count: notices.length }]
      : []),
  ];

  return (
    <div className="page-container min-h-[60dvh] pt-5 pb-12 sm:pt-8 sm:pb-16">
      {selectedFileId ? (
        <MaterialPreviewDialog
          key={selectedFileId}
          file={
            selectedMaterial ?? {
              id: selectedFileId,
              title: 'Recurso académico',
              academicYear: null,
              createdAt: '',
              fileType: '',
            }
          }
          focusTargetId={
            selectedMaterial ? `search-preview-${selectedFileId}` : 'material-search-query'
          }
          onRequestClose={() => router.replace(toMaterialSearchHref(state), { scroll: false })}
          navigation={{ previous: adjacent(-1), next: adjacent(1) }}
          open
          subjectName={selectedMaterial?.subject.name ?? 'Materia'}
        />
      ) : null}
      {strongSubject ? (
        <div className="mb-6">
          <PageTitle lead={strongSubject.name} className="text-3xl sm:text-4xl" />
          <p className="mt-3 text-sm text-muted-foreground">
            {`${strongSubject.faculty.shortName} (${strongSubject.faculty.university.shortName}) · `}
            {strongSubject.code ? `Código ${strongSubject.code} · ` : ''}Recursos publicados para
            esta materia.
          </p>
          <Link
            className={cn(
              'mt-2 inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-bold text-link',
              focusRing,
            )}
            href={allSubjectsHref}
          >
            Buscar en todas las materias
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      ) : (
        <h1 className="sr-only">{state.q ? `Resultados para “${state.q}”` : 'Buscá materiales'}</h1>
      )}
      <form
        aria-label="Buscar materiales"
        className="relative flex h-16 items-center gap-3 p-2 pl-5"
        onSubmit={handleSubmit}
        role="search"
      >
        <Search
          aria-hidden="true"
          className="pointer-events-none relative z-10 size-5 shrink-0"
          strokeWidth={2}
        />
        <label className="sr-only" htmlFor="material-search-query">
          Buscar por materia o recurso
        </label>
        <Input
          className="absolute inset-0 size-full min-w-0 rounded-[14px] border-2 border-foreground bg-card py-3 pr-28 pl-14 text-base font-bold shadow-pop focus-visible:ring-[3px]"
          id="material-search-query"
          name="q"
          onChange={(event) => setQueryInput(event.target.value)}
          placeholder="Buscá materia, parcial o apunte"
          type="search"
          value={queryInput}
        />
        <Button className="relative z-10 ml-auto shrink-0 px-4 sm:px-6" type="submit">
          Buscar
        </Button>
      </form>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <p aria-live="polite">
          {resultTotal === null
            ? requestState.status === 'error'
              ? 'No pudimos completar la búsqueda.'
              : 'Buscando recursos…'
            : `${resultTotal} ${resultTotal === 1 ? 'material encontrado' : 'materiales encontrados'}`}
        </p>
        <FacultyScope state={state} />
      </div>
      <nav
        aria-label="Grupos de resultados"
        className="mt-4 flex min-w-0 gap-2 overflow-x-auto border-b border-line pb-1"
      >
        {groups.map(({ id, label, icon: Icon, count }) => (
          <button
            aria-pressed={group === id}
            className={cn(
              'inline-flex min-h-11 shrink-0 touch-manipulation items-center gap-2 rounded-t-md border-b-2 px-3 text-sm font-bold',
              group === id
                ? 'border-link text-link'
                : 'border-transparent text-muted-foreground hover:bg-card',
              focusRing,
            )}
            key={id}
            onClick={() => setGroup(id)}
            type="button"
          >
            <Icon aria-hidden="true" className="size-4" />
            {label}
            {count !== undefined && count !== null ? (
              <span
                className={cn(
                  'rounded-full px-1.5 text-sm tabular-nums',
                  group === id ? 'bg-link text-white' : 'bg-secondary text-foreground',
                )}
              >
                {count}
              </span>
            ) : null}
          </button>
        ))}
      </nav>
      {ready ? (
        <PartialContextNotice
          filterOptionsUnavailable={filterOptions.status === 'error'}
          onRetryFilterOptions={retryFilterOptions}
          onRetrySearch={retrySearch}
          suggestionsUnavailable={ready.suggestionsStatus === 'error'}
        />
      ) : null}
      {filtersAreActive ? (
        <div aria-label="Filtros activos" className="mt-4 flex flex-wrap gap-2">
          {state.resourceType ? (
            <Button
              aria-label={`Quitar filtro Tipo: ${resourceTypeLabel(state.resourceType)}`}
              onClick={() => clearFilter('resourceType')}
              size="sm"
              variant="outline"
            >
              Tipo: {resourceTypeLabel(state.resourceType)} ×
            </Button>
          ) : null}
          {state.subjectId ? (
            <Button
              aria-label="Quitar filtro Materia"
              onClick={() => clearFilter('subjectId')}
              size="sm"
              variant="outline"
            >
              Materia ×
            </Button>
          ) : null}
          {state.academicYear ? (
            <Button
              aria-label={`Quitar filtro Ciclo lectivo: ${state.academicYear}`}
              onClick={() => clearFilter('academicYear')}
              size="sm"
              variant="outline"
            >
              Ciclo: {state.academicYear} ×
            </Button>
          ) : null}
          {state.professorId ? (
            <Button
              aria-label="Quitar filtro Profesor"
              onClick={() => clearFilter('professorId')}
              size="sm"
              variant="outline"
            >
              Profesor ×
            </Button>
          ) : null}
          <Button
            onClick={() =>
              updateSearch({
                ...state,
                subjectId: undefined,
                resourceType: undefined,
                academicYear: undefined,
                professorId: undefined,
                page: 1,
              })
            }
            size="sm"
            variant="ghost"
          >
            Quitar todos
          </Button>
        </div>
      ) : null}
      <div
        className={cn(
          'mt-6 grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]',
          group !== 'all' && 'lg:grid-cols-1',
        )}
      >
        <div className="min-w-0 space-y-6">
          {show('subjects') && !strongSubject && subjects.length ? (
            <section aria-label="Materias coincidentes">
              <h2
                id="matching-subjects"
                className="flex items-center justify-between gap-3 text-xl font-extrabold tracking-[-0.03em] sm:text-2xl"
              >
                <span>
                  Materias coincidentes{' '}
                  <span className="text-base text-muted-foreground">{subjects.length}</span>
                </span>
                {group === 'all' && subjects.length > 1 ? (
                  <button
                    className={cn(
                      'inline-flex min-h-11 items-center gap-1 rounded-sm text-sm font-bold text-link',
                      focusRing,
                    )}
                    onClick={() => setGroup('subjects')}
                    type="button"
                  >
                    Ver las {subjects.length}
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </button>
                ) : null}
              </h2>
              <div className="mt-3 grid gap-3">
                {(group === 'all' ? subjects.slice(0, 2) : subjects).map((subject, index) => (
                  <MatchingSubjectCard
                    subject={subject}
                    query={state.q}
                    key={subject.id}
                    className={cn(
                      index === 0 && 'border-2 shadow-pop',
                      group === 'all' && index === 1 && 'hidden sm:flex',
                    )}
                    fallbackHref={toMaterialSearchHref({
                      ...state,
                      q: subject.name,
                      subjectId: subject.id,
                      scope: undefined,
                      page: 1,
                    })}
                  />
                ))}
              </div>
            </section>
          ) : null}
          {group === 'subjects' && strongSubject ? (
            <p className="text-sm text-muted-foreground">
              Estás buscando en {strongSubject.name}.{' '}
              <Link
                className="inline-flex min-h-11 items-center font-bold text-link underline"
                href={`/materias/${encodeURIComponent(strongSubject.code ?? strongSubject.id)}`}
              >
                Ir a la materia
              </Link>
            </p>
          ) : null}
          {group === 'subjects' && ready && !subjects.length && !strongSubject ? (
            <EmptyState
              illustration="search"
              context="BÚSQUEDA"
              heading="No encontramos materias coincidentes"
              description="Probá con el nombre o código de una materia."
              action={
                <Button asChild>
                  <Link href="/universidades">Explorar materias</Link>
                </Button>
              }
            />
          ) : null}
          <div className={cn(!show('materials') && 'hidden')}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-extrabold tracking-[-0.03em] sm:text-2xl">
                Materiales{' '}
                {resultTotal !== null ? (
                  <span className="text-base text-muted-foreground">{resultTotal}</span>
                ) : null}
              </h2>
            </div>
            <section
              aria-label="Filtros de materiales"
              className="flex min-w-0 items-center gap-2 py-1 sm:rounded-t-2xl sm:border-[1.5px] sm:border-foreground sm:bg-background sm:px-3 sm:py-2"
            >
              <CompactMaterialFilters
                state={state}
                subjects={filterOptions.status === 'ready' ? filterOptions.subjects : []}
                onChange={(patch) => {
                  const nextState = { ...state, ...patch, page: 1 };
                  if ('professorId' in patch && !patch.professorId) {
                    onCompactProfessorClear(toMaterialSearchHref(nextState));
                  }
                  updateSearch(nextState);
                }}
              />
              <div className="shrink-0 lg:hidden">
                <FilterSheet
                  onApply={applyFilters}
                  onClear={clearDraftFilters}
                  title="Filtrar materiales"
                  trigger={
                    <Button variant="outline" className="px-3">
                      Mostrar filtros
                    </Button>
                  }
                >
                  <FilterSheetFieldSet legend="Refiná los resultados">
                    <FilterFields
                      draft={draftFilters}
                      idPrefix="mobile-filter"
                      onChange={setDraftFilters}
                      options={filterOptions}
                    />
                  </FilterSheetFieldSet>
                </FilterSheet>
              </div>
            </section>
            {requestState.status === 'loading' ? (
              <LoadingState
                className="mt-6"
                description="Estamos buscando materias y recursos publicados."
              />
            ) : null}
            {requestState.status === 'error' ? (
              <div className="mt-6 grid gap-4">
                <ErrorState
                  description="Conservamos tu búsqueda y filtros para que puedas intentarlo de nuevo."
                  action={<Button onClick={retrySearch}>Reintentar</Button>}
                />
              </div>
            ) : null}
            {ready && ready.results.data.length > 0 && show('materials') ? (
              <section aria-labelledby="resource-results" className="mt-3 sm:mt-0">
                <h2 className="sr-only" id="resource-results">
                  Recursos encontrados
                </h2>
                <div className="grid gap-3 sm:gap-0 sm:overflow-hidden sm:rounded-b-2xl sm:border-[1.5px] sm:border-t-0 sm:border-foreground sm:bg-card">
                  {ready.results.data.map((material) => (
                    <SearchResourceRow
                      href={previewHref(material.id)}
                      key={material.id}
                      material={material}
                      query={state.q}
                    />
                  ))}
                </div>
                {ready.results.meta.totalPages > 1 ? (
                  <nav
                    aria-label="Paginación de resultados"
                    className="mt-8 flex items-center justify-between gap-4"
                  >
                    {state.page > 1 ? (
                      <Button asChild variant="outline">
                        <Link href={toMaterialSearchHref({ ...state, page: state.page - 1 })}>
                          <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={1.8} />
                          Anterior
                        </Link>
                      </Button>
                    ) : (
                      <span />
                    )}
                    <p className="text-sm text-secondary-foreground">
                      Página {ready.results.meta.page} de {ready.results.meta.totalPages}
                    </p>
                    {state.page < ready.results.meta.totalPages ? (
                      <Button asChild variant="outline">
                        <Link href={toMaterialSearchHref({ ...state, page: state.page + 1 })}>
                          Siguiente
                          <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.8} />
                        </Link>
                      </Button>
                    ) : (
                      <span />
                    )}
                  </nav>
                ) : null}
              </section>
            ) : null}
            {requestState.status === 'ready' && requestState.results.data.length === 0 ? (
              <EmptyState
                illustration="search"
                context="BÚSQUEDA"
                className="mt-8"
                heading={
                  filtersAreActive
                    ? 'No hay resultados con estos filtros'
                    : state.q
                      ? 'No encontramos coincidencias'
                      : 'Todavía no hay recursos públicos'
                }
                description={
                  filtersAreActive
                    ? 'Probá quitar uno o más filtros para ampliar los resultados.'
                    : state.q
                      ? 'No encontramos recursos públicos para esta búsqueda.'
                      : 'Todavía no hay recursos públicos para mostrar.'
                }
                action={
                  <div className="flex flex-wrap justify-center gap-3">
                    <Button asChild>
                      <Link
                        href={
                          state.subjectId
                            ? `/materiales/nuevo?subjectId=${encodeURIComponent(state.subjectId)}`
                            : '/materiales/nuevo'
                        }
                      >
                        ¿Lo tenés? Subilo
                      </Link>
                    </Button>
                    {filtersAreActive ? (
                      <Button
                        onClick={() =>
                          updateSearch({
                            ...state,
                            subjectId: undefined,
                            resourceType: undefined,
                            academicYear: undefined,
                            professorId: undefined,
                            page: 1,
                          })
                        }
                        variant="outline"
                      >
                        Quitar todos los filtros
                      </Button>
                    ) : state.q ? (
                      <Button
                        onClick={() => updateSearch({ ...state, q: '', page: 1 })}
                        variant="outline"
                      >
                        Borrar búsqueda
                      </Button>
                    ) : null}
                  </div>
                }
              />
            ) : null}
          </div>
        </div>
        <div className="min-w-0 space-y-4">
          {show('experiences') && relatedSubjectIds.length ? (
            <RelatedExperiences key={relatedSubjectIds.join(',')} subjectIds={relatedSubjectIds} />
          ) : null}
          {show('events') && events.length ? (
            <section
              aria-labelledby="matching-events"
              className="rounded-2xl border-[1.5px] border-foreground bg-card p-4"
            >
              <h2 id="matching-events" className="text-xl font-extrabold tracking-[-0.03em]">
                Eventos
              </h2>
              <div className="mt-3 grid gap-3">
                {events.map((event) => (
                  <Link
                    className={cn('flex min-h-11 items-start gap-3 rounded-lg py-2', focusRing)}
                    href={eventSuggestionHref(event)}
                    key={event.id}
                  >
                    <span
                      aria-hidden="true"
                      className="grid size-11 shrink-0 place-items-center rounded-lg border border-foreground bg-pastel-lime"
                    >
                      <CalendarDays className="size-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-extrabold break-words">
                        <QueryHighlight query={state.q} text={event.title} />
                      </span>
                      <span className="mt-1 block text-sm text-muted-foreground">
                        {eventSuggestionDetail(event)}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
          {show('classifieds') && notices.length ? (
            <section
              aria-labelledby="matching-classifieds"
              className="rounded-2xl border-[1.5px] border-foreground bg-card p-4"
            >
              <h2 id="matching-classifieds" className="text-xl font-extrabold tracking-[-0.03em]">
                Clasificados
              </h2>
              <div className="mt-3 grid gap-3">
                {notices.map((notice) => (
                  <Link
                    className={cn('flex min-h-11 items-start gap-3 rounded-lg py-2', focusRing)}
                    href={noticePath(notice.id)}
                    key={notice.id}
                  >
                    <span
                      aria-hidden="true"
                      className="grid size-11 shrink-0 place-items-center rounded-lg border border-foreground bg-pastel-pink"
                    >
                      <Tag className="size-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-extrabold break-words">
                        <QueryHighlight query={state.q} text={notice.title} />
                      </span>
                      <span className="mt-1 block text-sm text-muted-foreground">
                        {intents[notice.intent]}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
          {group === 'all' ? (
            <section
              aria-labelledby="search-contribute"
              className="relative isolate overflow-hidden rounded-2xl border-[1.5px] border-foreground bg-pastel-pink p-4"
            >
              <div className="relative z-10 max-w-[220px] pr-7">
                <h2
                  id="search-contribute"
                  className="text-xl leading-tight font-extrabold tracking-[-0.03em]"
                >
                  ¿Buscabas un parcial que no está?
                </h2>
                <p className="mt-2 text-sm text-foreground">
                  Si lo tenés, subilo: el próximo que lo busque lo encuentra.
                </p>
                <Button asChild className="mt-3">
                  <Link href="/subir">
                    <Upload aria-hidden="true" className="size-4" />
                    Subir material
                  </Link>
                </Button>
              </div>
              <Illustration
                className="absolute right-[-24px] bottom-[-8px] -z-0 w-[125px]"
                name="gatoCargando"
                sizes="125px"
              />
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** «en tu facultad» or «en todas las facultades», with the switch to the other. */
function FacultyScope({ state }: { state: MaterialSearchState }) {
  const router = useRouter();
  const ubicacion = useUbicacionStore((store) => store.ubicacion);
  const facultyId = facultyOf(state);
  const isUbicacion = Boolean(facultyId) && facultyId === ubicacion?.facultyId;
  // Another facultad (a shared link) needs its name from the catalog.
  const [fetched, setFetched] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    if (!facultyId || isUbicacion) return;
    let active = true;
    getInstitutions()
      .then((tree) => {
        for (const university of tree) {
          const faculty = university.faculties.find((entry) => entry.id === facultyId);
          if (faculty && active) {
            setFetched({ id: facultyId, name: `${faculty.shortName} · ${university.shortName}` });
          }
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [facultyId, isUbicacion]);

  const name = isUbicacion
    ? `${ubicacion!.facultyShortName} · ${ubicacion!.universityShortName}`
    : fetched && fetched.id === facultyId
      ? fetched.name
      : null;

  if (!facultyId && state.facultad !== FACULTAD_TODAS) return null;
  const go = (facultad: string) =>
    router.push(toMaterialSearchHref({ ...state, facultad, page: 1 }));

  return (
    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-muted-foreground">
      <span>Buscando</span>
      <strong className="text-foreground">
        {facultyId ? `en ${name ?? 'una facultad'}` : 'en todas las facultades'}
      </strong>
      {facultyId ? (
        <Button onClick={() => go(FACULTAD_TODAS)} size="sm" variant="outline">
          Buscar en todas
        </Button>
      ) : ubicacion ? (
        <Button onClick={() => go(ubicacion.facultyId)} size="sm" variant="outline">
          Solo en {ubicacion.facultyShortName} · {ubicacion.universityShortName}
        </Button>
      ) : null}
    </p>
  );
}

export function MaterialSearchPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const ubicacion = useUbicacionStore((store) => store.ubicacion);
  const ubicacionReady = useUbicacionStore((store) => store.ready);
  const selectedFileId = searchParams.get('archivo') || undefined;
  const rawQuery = searchParams.toString();
  const resultParams = new URLSearchParams(rawQuery);
  resultParams.delete('archivo');
  const rawSearch = resultParams.toString();
  // Sort and page only reorder the resources, so they reload results without a remount.
  resultParams.delete('sort');
  resultParams.delete('page');
  const searchContextKey = resultParams.toString();
  const state = useMemo(
    () => parseMaterialSearchState(new URLSearchParams(rawSearch)),
    [rawSearch],
  );
  const needsFaculty = ubicacionReady && Boolean(ubicacion) && !state.facultad;
  const professorClearHref = useRef<string>(undefined);

  useLayoutEffect(() => {
    if (professorClearHref.current === toMaterialSearchHref(state)) {
      document.getElementById(compactProfessorFilterId)?.focus();
    }
    professorClearHref.current = undefined;
  }, [state]);

  // Search starts at the ubicación, written into the URL so a shared link keeps it.
  useEffect(() => {
    if (!needsFaculty || !ubicacion) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set('facultad', ubicacion.facultyId);
    router.replace(`/buscar?${params.toString()}`, { scroll: false });
  }, [needsFaculty, router, searchParams, ubicacion]);

  if (needsFaculty) return null;
  return (
    <SearchContent
      key={searchContextKey}
      onCompactProfessorClear={(href) => {
        professorClearHref.current = href;
      }}
      rawQuery={rawQuery}
      selectedFileId={selectedFileId}
      state={state}
    />
  );
}
