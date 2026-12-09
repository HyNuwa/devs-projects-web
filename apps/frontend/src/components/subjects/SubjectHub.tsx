'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ArrowUp, PencilLine, Search } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';

import { focusRing, MoreLink, SectionEyebrow } from '@/components/home/home-ui';
import {
  Breadcrumb,
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  PageTitle,
} from '@/components/ui/shadcn';
import { cn } from '@/components/ui/shadcn/utils';
import { api } from '@/lib/api';
import { getApiError, getData } from '@/lib/apiHelpers';
import { browsePath } from '@/lib/catalog-client';
import { getMaterialDiscovery, materialResourceTypes } from '@/lib/discovery-client';
import { resourceTypeLabel } from '@/lib/presentation-labels';
import { getTopMaterials, type TopMaterial } from '@/lib/ranking-client';
import { byCareerName, trailPlacement } from '@/lib/subject-context';
import { useSubjectExperiencesSummary } from '@/lib/use-subject-experiences-summary';
import { useUbicacionStore } from '@/stores/ubicacionStore';
import { SubjectFollowControl } from './SubjectFollowControl';
import type { Material, MaterialResourceType } from '@/types/material';
import type { SubjectHub as SubjectHubType } from '@/types/subject';

import {
  Catedra,
  MaterialCard,
  SubjectExperiences,
  SubjectNumbers,
  tileTypes,
  TopMaterials,
  TypeTiles,
  WriteCard,
} from './subject-hub-parts';

type SubjectHubData = {
  top: TopMaterial[];
  subject: SubjectHubType;
};

type SubjectHubState =
  | { status: 'loading' }
  | { data: SubjectHubData; status: 'ready' }
  | { error: string; status: 'error' };

type MaterialsResult =
  | { key: string; status: 'ready'; items: Material[]; total: number }
  | { key: string; status: 'error' };

type TypeCounts = { counts: Partial<Record<MaterialResourceType, number>>; subjectId: string };

const LIST_LIMIT = 20;

type Placement = SubjectHubType['studyPlans'][number];

/** «FI (UNJU) · Ingeniería Informática · Año 2 · Cuatrimestre 1 · 6 créditos» */
function placementLabel(plan: Placement): string {
  const { career } = plan.studyPlan;
  return [
    `${career.faculty.shortName} (${career.faculty.university.shortName})`,
    career.name,
    ...(plan.year === null
      ? ['Optativa']
      : [`Año ${plan.year}`, plan.semester === 0 ? 'Anual' : `Cuatrimestre ${plan.semester}`]),
    ...(plan.credits ? [`${plan.credits} créditos`] : []),
  ].join(' · ');
}

/** The concept's eyebrow: «1.º año · 1.º cuatrimestre · 8 créditos» of the current carrera. */
function placementEyebrow(plan: Placement | null): string | null {
  if (!plan) return null;
  return [
    ...(plan.year === null
      ? ['Optativa']
      : [`${plan.year}.º año`, plan.semester === 0 ? 'Anual' : `${plan.semester}.º cuatrimestre`]),
    ...(plan.credits ? [`${plan.credits} créditos`] : []),
  ].join(' · ');
}

/**
 * The two tones of the title: the last word in blue, or the last two when the
 * last one is a short tail such as «I» or «II».
 */
function splitTitle(name: string): { accent?: string; lead: string } {
  const words = name.trim().split(/\s+/);
  if (words.length < 2) return { lead: name };
  const tail = words[words.length - 1].length <= 3 && words.length > 2 ? 2 : 1;
  return { accent: words.slice(-tail).join(' '), lead: words.slice(0, -tail).join(' ') };
}

const parseType = (value: string | null): MaterialResourceType | null =>
  (materialResourceTypes as readonly string[]).includes(value ?? '')
    ? (value as MaterialResourceType)
    : null;

export function SubjectHub({ code }: { code: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.get('q')?.trim() ?? '';
  const resourceType = parseType(searchParams.get('resourceType'));
  const myCareers = useUbicacionStore((store) => store.myCareers);
  const summary = useSubjectExperiencesSummary(code);
  const [attempt, setAttempt] = useState(0);
  const [materialsAttempt, setMaterialsAttempt] = useState(0);
  const [state, setState] = useState<SubjectHubState>({ status: 'loading' });
  const [materialsResult, setMaterialsResult] = useState<MaterialsResult | null>(null);
  const [typeCounts, setTypeCounts] = useState<TypeCounts | null>(null);
  const subjectId = state.status === 'ready' ? state.data.subject.id : null;
  const materialsKey = JSON.stringify([subjectId, query, resourceType, materialsAttempt]);
  const currentMaterials = materialsResult?.key === materialsKey ? materialsResult : null;

  // Materials follow the materia search and type in the URL (openspec academic-resources/discovery).
  useEffect(() => {
    if (!subjectId) return;
    let isCurrent = true;
    getMaterialDiscovery({
      limit: LIST_LIMIT,
      page: 1,
      sort: query ? 'RELEVANCE' : 'RECENT',
      subjectId,
      ...(query ? { search: query } : {}),
      ...(resourceType ? { resourceType } : {}),
    })
      .then((result) => {
        if (isCurrent)
          setMaterialsResult({
            items: result.data,
            key: materialsKey,
            status: 'ready',
            total: result.meta?.total ?? result.data.length,
          });
      })
      .catch(() => {
        if (isCurrent) setMaterialsResult({ key: materialsKey, status: 'error' });
      });
    return () => {
      isCurrent = false;
    };
  }, [materialsKey, subjectId, query, resourceType]);

  // One count per type tile, read from the list total; a failed count hides only its number.
  useEffect(() => {
    if (!subjectId) return;
    let isCurrent = true;
    void Promise.allSettled(
      tileTypes.map((type) =>
        getMaterialDiscovery({ limit: 1, page: 1, resourceType: type, subjectId }),
      ),
    ).then((results) => {
      if (!isCurrent) return;
      const counts: TypeCounts['counts'] = {};
      results.forEach((result, index) => {
        if (result.status === 'fulfilled' && typeof result.value?.meta?.total === 'number') {
          counts[tileTypes[index]] = result.value.meta.total;
        }
      });
      setTypeCounts({ counts, subjectId });
    });
    return () => {
      isCurrent = false;
    };
  }, [subjectId]);

  useEffect(() => {
    let isCurrent = true;

    void Promise.all([
      api.get<SubjectHubType>(`/subjects/${encodeURIComponent(code)}`),
      // The ranking is a bonus: the materia page loads without it.
      getTopMaterials(code).catch(() => null),
    ])
      .then(([subjectResponse, topMaterials]) => {
        const subject = getData(subjectResponse);
        if (isCurrent) {
          setState({
            data: { subject, top: topMaterials?.entries ?? [] },
            status: 'ready',
          });
        }
      })
      .catch((error: unknown) => {
        if (isCurrent) setState({ error: getApiError(error), status: 'error' });
      });

    return () => {
      isCurrent = false;
    };
  }, [attempt, code]);

  const urlWith = (changes: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(changes).forEach(([key, value]) =>
      value ? params.set(key, value) : params.delete(key),
    );
    const suffix = params.toString();
    return suffix ? `${pathname}?${suffix}` : pathname;
  };

  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = String(new FormData(event.currentTarget).get('q') ?? '').trim();
    router.replace(urlWith({ q: next || null }), { scroll: false });
  };

  if (state.status === 'loading') {
    return (
      <div className="page-container grid py-12 sm:py-16">
        <LoadingState
          description="Estamos reuniendo el contexto y los aportes de esta materia."
          heading="Cargando materia"
        />
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="mx-auto grid w-full max-w-3xl gap-5 px-3 py-12 sm:px-6 sm:py-16">
        <ErrorState
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button onClick={() => setAttempt((value) => value + 1)}>Reintentar</Button>
              <Button asChild>
                <Link href="/universidades">Volver a materias</Link>
              </Button>
            </div>
          }
          description={state.error}
          heading="No pudimos cargar esta materia"
        />
      </div>
    );
  }

  const { subject, top } = state.data;
  const placements = [...subject.studyPlans].sort(byCareerName);
  const here = trailPlacement(placements, searchParams.get('carrera'), myCareers);
  const career = here?.studyPlan.career ?? null;
  const careerHref = career
    ? browsePath.career(career.faculty.university.shortName, career.faculty.shortName, career.code)
    : browsePath.universities();
  const encodedCode = encodeURIComponent(code);
  const uploadHref = `/materiales/nuevo?subjectId=${encodeURIComponent(subject.id)}`;
  const experiencesHref = `/experiencias/${encodedCode}${
    career ? `?carrera=${encodeURIComponent(career.id)}` : ''
  }`;
  const eyebrow = placementEyebrow(here);
  const title = splitTitle(subject.name);
  const experiencesTotal =
    summary.state.status === 'ready'
      ? summary.state.summary.reviews.count + summary.state.summary.exams.count
      : null;
  const counts = typeCounts?.subjectId === subject.id ? typeCounts.counts : {};
  const filtered = Boolean(query || resourceType);
  const searchHref = `/buscar?${new URLSearchParams({
    subjectId: subject.id,
    ...(resourceType ? { resourceType } : {}),
    ...(query ? { q: query } : {}),
  }).toString()}`;

  return (
    <div className="page-container pt-1 pb-12 sm:pb-16">
      <Breadcrumb
        aria-label="Ruta"
        items={[
          { href: browsePath.universities(), label: 'Universidades' },
          ...(career
            ? [
                {
                  href: browsePath.university(career.faculty.university.shortName),
                  label: career.faculty.university.shortName,
                },
                {
                  href: browsePath.faculty(
                    career.faculty.university.shortName,
                    career.faculty.shortName,
                  ),
                  label: career.faculty.shortName,
                },
                { href: careerHref, label: career.name },
              ]
            : []),
          { label: subject.name },
        ]}
      />

      <header className="mt-6 flex flex-col gap-5 sm:mt-[30px] lg:flex-row lg:items-end lg:justify-between lg:gap-8">
        <div className="min-w-0">
          {subject.code || eyebrow ? (
            <div className="flex flex-wrap items-center gap-3">
              {subject.code ? (
                <span className="rounded-lg border-[1.5px] border-foreground bg-secondary px-2.5 py-1 font-sans text-[0.8125rem] font-extrabold tracking-[0.06em] text-link">
                  {subject.code}
                </span>
              ) : null}
              {eyebrow ? <SectionEyebrow>{eyebrow}</SectionEyebrow> : null}
            </div>
          ) : null}
          <PageTitle
            accent={title.accent}
            breakBeforeAccent
            className="mt-4 text-[2.375rem] text-balance leading-[0.95] tracking-[-0.055em] break-words sm:text-6xl lg:text-[4.375rem] lg:leading-[0.92]"
            lead={title.lead}
          />
          <p className="mt-4 max-w-[600px] font-sans text-base leading-relaxed font-medium text-[#3D4459] sm:text-[1.0625rem]">
            {subject.description ??
              'Todo lo que la comunidad compartió para cursarla y rendirla: parciales, finales, apuntes y experiencias.'}
          </p>
          {placements.length > 0 ? (
            <ul className="mt-3 grid gap-1" role="list">
              {placements.map((placement) => (
                <li
                  className="font-sans text-sm font-semibold text-muted-foreground"
                  key={placementLabel(placement)}
                >
                  {placementLabel(placement)}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="grid shrink-0 grid-cols-2 gap-2.5 sm:flex sm:flex-wrap lg:pb-1">
          <div className="order-last col-span-2 grid sm:order-none sm:block">
            <SubjectFollowControl subjectId={subject.id} code={code} />
          </div>
          <Button asChild className="px-3 whitespace-nowrap sm:px-6" size="lg" variant="outline">
            <Link href={`/materias/${encodedCode}/resenar`}>
              <PencilLine aria-hidden="true" className="size-4" />
              Escribir reseña
            </Link>
          </Button>
          <Button
            asChild
            className="order-first px-3 whitespace-nowrap sm:order-none sm:px-6"
            size="lg"
          >
            <Link href={uploadHref}>
              <ArrowUp aria-hidden="true" className="size-4" />
              Subir material
            </Link>
          </Button>
        </div>
      </header>

      <div className="mt-6 grid items-start gap-x-7 gap-y-6 sm:mt-7 lg:grid-cols-[minmax(0,1fr)_330px] lg:grid-rows-[auto_auto_auto_auto_1fr] lg:gap-y-4">
        <SubjectNumbers
          className="lg:col-start-2 lg:row-start-2"
          experiencesHref={experiencesHref}
          materialCount={subject.stats.materialCount}
          onRetry={summary.retry}
          state={summary.state}
        />

        <div className="min-w-0 lg:col-span-2 lg:row-start-1 lg:mb-[18px]">
          <TypeTiles
            active={resourceType}
            counts={counts}
            hrefFor={(type) => urlWith({ resourceType: type })}
          />
        </div>

        <div className="grid min-w-0 gap-10 lg:col-start-1 lg:row-span-4 lg:row-start-2">
          <section aria-labelledby="subject-materials" className="min-w-0">
            <div className="flex items-end justify-between gap-4">
              <div className="min-w-0">
                <SectionEyebrow className="mb-2.5">
                  {filtered ? 'Recursos · filtrado' : 'Recursos'}
                </SectionEyebrow>
                <h2
                  className="font-sans text-[1.625rem] leading-tight font-extrabold tracking-[-0.035em] text-balance text-foreground sm:text-[1.875rem]"
                  id="subject-materials"
                >
                  {resourceType ? resourceTypeLabel(resourceType, 'plural') : 'Materiales'}
                </h2>
                <p className="mt-1.5 font-sans text-[0.9375rem] font-medium text-muted-foreground">
                  {resourceType
                    ? `${resourceTypeLabel(resourceType, 'plural')} de esta materia, de lo más reciente a lo más antiguo.`
                    : 'Materiales compartidos para esta materia.'}
                </p>
              </div>
              {currentMaterials?.status === 'ready' &&
              currentMaterials.total > currentMaterials.items.length ? (
                <MoreLink href={searchHref}>Ver los {currentMaterials.total} en Buscar</MoreLink>
              ) : null}
            </div>

            <form className="mt-[18px] flex gap-2" onSubmit={search} role="search">
              <label className="sr-only" htmlFor="subject-material-search">
                Buscar en {subject.name}
              </label>
              <div className="relative min-w-0 flex-1">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                  strokeWidth={2.2}
                />
                <input
                  className={cn(
                    'min-h-11 w-full min-w-0 rounded-[11px] border-[1.5px] border-foreground bg-card py-2 pr-3 pl-10 font-sans text-[0.9375rem] font-semibold text-foreground placeholder:text-muted-foreground',
                    focusRing,
                  )}
                  defaultValue={query}
                  id="subject-material-search"
                  key={query}
                  name="q"
                  placeholder="Parcial 1, resumen, final…"
                  type="search"
                />
              </div>
              <Button className="shrink-0" type="submit" variant="outline">
                Buscar
              </Button>
            </form>

            <div className="mt-[18px] grid gap-4">
              {filtered ? null : <TopMaterials entries={top} subjectName={subject.name} />}
              {!currentMaterials ? (
                <LoadingState heading="Cargando materiales" />
              ) : currentMaterials.status === 'error' ? (
                <ErrorState
                  action={
                    <Button onClick={() => setMaterialsAttempt((value) => value + 1)}>
                      Reintentar
                    </Button>
                  }
                  description="Revisá tu conexión y probá de nuevo."
                  heading="No pudimos cargar los materiales"
                />
              ) : currentMaterials.items.length === 0 ? (
                query ? (
                  <EmptyState
                    illustration="search"
                    context="BÚSQUEDA"
                    action={
                      <Button asChild>
                        <Link href={uploadHref}>¿Lo tenés? Subilo</Link>
                      </Button>
                    }
                    description="Probá con otras palabras o borrá la búsqueda para ver todos."
                    heading={`No encontramos materiales para «${query}»`}
                  />
                ) : (
                  <EmptyState
                    illustration="materials"
                    context="RECURSOS DE LA MATERIA"
                    action={
                      <Button asChild>
                        <Link href={uploadHref}>
                          {resourceType === 'FINAL' ? 'Subir un final' : 'Subir material'}
                        </Link>
                      </Button>
                    }
                    description={
                      resourceType
                        ? 'Cuando compartan materiales de este tipo, aparecerán acá.'
                        : 'Cuando compartan materiales para esta materia, aparecerán en este archivo.'
                    }
                    heading={
                      resourceType
                        ? `Todavía no hay ${resourceTypeLabel(resourceType, 'plural').toLocaleLowerCase('es')} en esta materia`
                        : 'Todavía no hay materiales públicos'
                    }
                  />
                )
              ) : (
                <ul className="grid gap-3.5 md:grid-cols-2" role="list">
                  {currentMaterials.items.map((material) => (
                    <li className="min-w-0" key={material.id}>
                      <MaterialCard material={material} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <SubjectExperiences code={code} subjectId={subject.id} total={experiencesTotal} />
        </div>

        <Catedra
          className="lg:col-start-2 lg:row-start-3"
          professors={subject.professors.map(({ professor }) => professor)}
        />
        <WriteCard className="lg:col-start-2 lg:row-start-4" code={code} />
      </div>
    </div>
  );
}
