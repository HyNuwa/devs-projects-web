'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { FolderOpen } from 'lucide-react';

import { ExperienceTabs } from '@/components/experiences/ExperienceTabs';
import { SubjectSummary } from '@/components/experiences/SubjectSummary';
import { SubjectTitleText } from '@/components/experiences/SubjectTitleText';
import { WriteExperienceMenu } from '@/components/experiences/WriteExperienceMenu';
import {
  Breadcrumb,
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  PageTitle,
} from '@/components/ui/shadcn';
import { parseSubjectExperiencesState } from '@/lib/subject-experiences-state';
import { placementEyebrow, trailPlacement } from '@/lib/subject-context';
import { useSubjectExperiencesSummary } from '@/lib/use-subject-experiences-summary';
import { useUbicacionStore } from '@/stores/ubicacionStore';
import type { SubjectHub } from '@/types/subject';
import { cn } from '@/components/ui/shadcn/utils';

/**
 * The materia experiencias page (openspec academic-community/experiences):
 * breadcrumb trail, placement eyebrow, resource link, writing menu, the shared
 * summary and the two public lists.
 */
export function SubjectExperiencesPage({ code, subject }: { code: string; subject: SubjectHub }) {
  const searchParams = useSearchParams();
  const myCareers = useUbicacionStore((store) => store.myCareers);
  const state = useMemo(() => parseSubjectExperiencesState(searchParams), [searchParams]);
  const { retry, state: summary } = useSubjectExperiencesSummary(code);
  const [filtersPassed, setFiltersPassed] = useState(false);

  const trail = trailPlacement(subject.studyPlans, state.careerId, myCareers);
  const career = trail?.studyPlan.career ?? null;
  const eyebrow = placementEyebrow(trail);
  const titleAccent = subject.name.split(' ').slice(1).join(' ');
  const shortRomanTitle = /^\S+\s+[IVXLCDM]+$/.test(subject.name);

  const empty =
    summary.status === 'ready' &&
    summary.summary.reviews.count === 0 &&
    summary.summary.exams.count === 0;

  return (
    <div className="page-container pb-12 pt-6">
      <div className="hidden lg:block">
        <Breadcrumb
          items={[
            { href: '/experiencias', label: 'Experiencias' },
            ...(career ? [{ label: career.name }] : []),
            { label: subject.name },
          ]}
        />
      </div>
      <header className="mt-5 flex items-end justify-between gap-3 lg:mt-6 lg:flex-wrap lg:gap-6">
        <div className="min-w-0 flex-1">
          {eyebrow ? (
            <p className="truncate text-xs font-extrabold uppercase tracking-[0.12em] text-primary lg:text-sm">{`Experiencias · ${eyebrow}`}</p>
          ) : null}
          <PageTitle
            lead={subject.name.split(' ')[0]}
            accent={titleAccent ? <SubjectTitleText name={titleAccent} /> : undefined}
            breakBeforeAccent={!shortRomanTitle}
            className={cn(
              'mt-3 text-[clamp(2.5rem,5vw,4.375rem)] leading-[0.96] sm:text-[clamp(2.5rem,5vw,4.375rem)]',
              shortRomanTitle && 'whitespace-nowrap',
            )}
          />
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <Button asChild variant="outline">
            <Link
              aria-label="Ver recursos de la materia"
              href={`/materias/${encodeURIComponent(code)}`}
            >
              <FolderOpen aria-hidden="true" />
              <span className="hidden lg:block">Ver recursos de la materia</span>
            </Link>
          </Button>
          <div
            className={cn(
              'right-4 z-30 lg:static lg:block lg:shadow-none',
              filtersPassed && !empty
                ? 'fixed bottom-[calc(6rem+env(safe-area-inset-bottom))] rounded-xl shadow-pop'
                : 'hidden',
            )}
            data-slot="experience-write-action"
          >
            <WriteExperienceMenu code={code} />
          </div>
        </div>
      </header>

      <div className="mt-5 grid gap-5 lg:mt-8 lg:gap-8">
        {summary.status === 'loading' ? (
          <LoadingState description="Cargando el resumen de la materia." />
        ) : summary.status === 'error' ? (
          <ErrorState
            action={
              <Button onClick={retry} variant="outline">
                Reintentar
              </Button>
            }
            description="No pudimos cargar el resumen. Las experiencias siguen disponibles abajo."
            heading="No pudimos cargar el resumen"
          />
        ) : empty ? (
          <EmptyState
            illustration="experiences"
            action={<WriteExperienceMenu code={code} label="Escribir la primera" />}
            description="Sé quien cuente primero cómo le fue en esta materia. Podés publicar como anónimo."
            heading={
              <>
                Nadie contó todavía cómo le fue en <SubjectTitleText name={subject.name} />
              </>
            }
          />
        ) : (
          <SubjectSummary summary={summary.summary} />
        )}

        {empty ? null : (
          <ExperienceTabs
            code={code}
            examCount={summary.status === 'ready' ? summary.summary.exams.count : undefined}
            reviewCount={summary.status === 'ready' ? summary.summary.reviews.count : undefined}
            state={state}
            subject={subject}
            onFiltersPassed={setFiltersPassed}
          />
        )}
      </div>
    </div>
  );
}
