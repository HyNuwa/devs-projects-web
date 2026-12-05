'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useFacultyOptions } from '@/components/events/event-page-parts';
import { Button, ErrorState, Input, LoadingState } from '@/components/ui/shadcn';
import { api } from '@/lib/api';
import { loginHrefForReturnPath } from '@/lib/auth-return-path';
import {
  categories,
  intents,
  listNotices,
  modalities,
  noticePath,
  noticePhoto,
  noticePrice,
  tutoringIntent,
  type Notice,
} from '@/lib/classifieds-client';
import { useAuthStore } from '@/stores/authStore';
import { useUbicacionStore } from '@/stores/ubicacionStore';
import { CatalogFeedback } from './CatalogFeedback';

const control = 'min-h-11 rounded-md border border-input bg-card px-3 text-sm';
const tabs = [
  ['', 'Todo'],
  ['items', 'Compra y venta'],
  ['tutoring', 'Tutorías'],
];
const href = (params: URLSearchParams) =>
  params.size ? `/clasificados?${params}` : '/clasificados';
type SubjectOption = { id: string; name: string; code: string | null };

export function useClassifiedSubjects(enabled: boolean) {
  const [loaded, setLoaded] = useState<{
    subjects: SubjectOption[];
    status: 'loading' | 'failed' | 'ready';
  }>({ subjects: [], status: 'loading' });

  useEffect(() => {
    if (!enabled || loaded.status !== 'loading') return;
    let active = true;
    void api
      .get<SubjectOption[]>('/subjects')
      .then(({ data }) => {
        if (active) setLoaded({ subjects: data, status: 'ready' });
      })
      .catch(() => {
        if (active) setLoaded({ subjects: [], status: 'failed' });
      });
    return () => {
      active = false;
    };
  }, [enabled, loaded.status]);

  const retry = () => {
    setLoaded({ subjects: [], status: 'loading' });
  };
  return {
    subjects: loaded.subjects,
    subjectStatus: loaded.status,
    retrySubjects: loaded.status === 'failed' ? retry : undefined,
  };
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
  const [value, setValue] = useState(initialValue);

  return (
    <div className="grid gap-1 text-sm font-medium">
      <label htmlFor={id}>{label}</label>
      <select
        className={control}
        id={id}
        name={name}
        value={value}
        onChange={(event) => setValue(event.target.value)}
      >
        <option value="">Todas</option>
        {value && !options.some(({ id }) => id === value) ? (
          <option value={value}>{selectedLabel}</option>
        ) : null}
        {options.map(({ id, label }) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
      <CatalogFeedback catalog={catalog} status={status} retry={retry} />
    </div>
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
  const tutoring = tab === 'tutoring';
  const { subjects, subjectStatus, retrySubjects } = useClassifiedSubjects(tutoring);
  const saved = params.get('saved') === 'true';
  const [attempt, setAttempt] = useState(0);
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
      if (typeof value === 'string' && value.trim()) next.set(name, value.trim());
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

  return (
    <main className="mx-auto grid w-full max-w-7xl gap-6 px-4 py-8 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-line bg-card p-6 sm:p-9">
        <div className="grid gap-2">
          <p className="font-bold text-primary">Entre estudiantes</p>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl">Clasificados</h1>
          <p className="text-muted-foreground">
            Comprá, vendé y encontrá tutorías en tu comunidad universitaria.
          </p>
        </div>
        <Button asChild>
          <Link
            href={viewer ? '/clasificados/nuevo' : loginHrefForReturnPath('/clasificados/nuevo')}
          >
            Publicar aviso
          </Link>
        </Button>
      </header>
      <nav aria-label="Vistas de Clasificados" className="flex flex-wrap gap-2">
        {tabs.map(([value, label]) => {
          const next = new URLSearchParams();
          if (value) next.set('tab', value);
          if (saved) next.set('saved', 'true');
          return (
            <Button asChild key={label} variant={tab === value ? 'primary' : 'outline'}>
              <Link href={href(next)} aria-current={tab === value ? 'page' : undefined}>
                {label}
              </Link>
            </Button>
          );
        })}
        <Button asChild variant={saved ? 'primary' : 'outline'}>
          <Link
            href={saved || viewer ? href(switchSaved) : loginHrefForReturnPath(href(switchSaved))}
          >
            {saved ? 'Ver todos los avisos' : 'Guardados'}
          </Link>
        </Button>
      </nav>
      <form
        key={query}
        onSubmit={filter}
        className="grid items-start gap-3 rounded-2xl border border-line bg-card p-4 sm:grid-cols-3 lg:grid-cols-4"
      >
        <label className="grid gap-1 text-sm font-medium">
          Buscar avisos
          <Input
            name="q"
            defaultValue={params.get('q') ?? ''}
            placeholder="¿Qué buscás?"
            maxLength={120}
          />
        </label>
        <CatalogFilter
          label="Facultad"
          name="facultyId"
          initialValue={params.get('facultyId') ?? ''}
          options={faculties}
          selectedLabel="Facultad seleccionada"
          catalog="facultades"
          status={facultyStatus}
          retry={retryFaculties}
        />
        <label className="grid gap-1 text-sm font-medium">
          Intención
          <select className={control} name="intent" defaultValue={params.get('intent') ?? ''}>
            <option value="">Todas</option>
            {options(
              Object.fromEntries(
                Object.entries(intents).filter(
                  ([value]) =>
                    !tab || (tab === 'tutoring') === tutoringIntent(value as keyof typeof intents),
                ),
              ),
            )}
          </select>
        </label>
        {tab !== 'tutoring' ? (
          <label className="grid gap-1 text-sm font-medium">
            Categoría
            <select className={control} name="category" defaultValue={params.get('category') ?? ''}>
              <option value="">Todas</option>
              {options(categories)}
            </select>
          </label>
        ) : null}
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
            <label className="grid gap-1 text-sm font-medium">
              Modalidad
              <select
                className={control}
                name="modality"
                defaultValue={params.get('modality') ?? ''}
              >
                <option value="">Todas</option>
                {options(modalities)}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Disponibilidad
              <select
                className={control}
                name="availability"
                defaultValue={params.get('availability') ?? ''}
              >
                <option value="">Cualquiera</option>
                <option value="specified">Con horarios indicados</option>
              </select>
            </label>
          </>
        ) : null}
        <label className="grid gap-1 text-sm font-medium">
          Precio máximo
          <Input
            type="number"
            name="maxPrice"
            min="0"
            max="2147483647"
            defaultValue={params.get('maxPrice') ?? ''}
          />
        </label>
        <Button className="self-end" type="submit">
          Aplicar filtros
        </Button>
      </form>
      {!authLoading && saved && !viewer ? (
        <Link href={loginHrefForReturnPath(href(new URLSearchParams(query)))}>
          Ingresá para ver tus guardados
        </Link>
      ) : !currentResult ? (
        <LoadingState heading="Cargando avisos…" />
      ) : currentResult.status === 'failed' ? (
        <ErrorState
          action={
            <Button onClick={retryNotices} type="button" variant="outline">
              Volver a cargar avisos
            </Button>
          }
          heading="No pudimos cargar los avisos."
        />
      ) : (
        <>
          {currentResult.items.length ? (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {currentResult.items.map((notice) => {
                const cover = notice.photos[0];
                return (
                  <li
                    key={notice.id}
                    className="overflow-hidden rounded-2xl border border-line bg-card"
                  >
                    <Link href={noticePath(notice.id)} className="block h-full hover:bg-secondary">
                      {cover ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          className="aspect-[2/1] w-full object-cover"
                          loading="lazy"
                          src={noticePhoto(notice.id, cover.id)}
                          alt=""
                        />
                      ) : null}
                      <div className="grid gap-2 p-5">
                        <p className="text-sm font-bold text-primary">
                          {intents[notice.intent]} · {notice.faculty.shortName}
                        </p>
                        <h2 className="break-words text-xl font-bold">{notice.title}</h2>
                        <p className="line-clamp-2 break-words text-sm text-muted-foreground">
                          {notice.description}
                        </p>
                        {noticePrice(notice) ? (
                          <p className="font-bold">{noticePrice(notice)}</p>
                        ) : null}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p role="status">No hay avisos con estos filtros.</p>
          )}
          {offset > 0 || currentResult.nextOffset !== null ? (
            <nav aria-label="Páginas de avisos" className="flex gap-2">
              {offset > 0 ? (
                <Button asChild variant="outline">
                  <Link href={pagination(Math.max(0, offset - 24))}>Anterior</Link>
                </Button>
              ) : null}
              {currentResult.nextOffset !== null ? (
                <Button asChild variant="outline">
                  <Link href={pagination(currentResult.nextOffset)}>Siguiente</Link>
                </Button>
              ) : null}
            </nav>
          ) : null}
        </>
      )}
    </main>
  );
}
