'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Heart } from 'lucide-react';
import type { ExperienceCardEntry } from '@/components/experiences/ExperienceCard';
import { AuthorLink } from '@/components/public-profile/AuthorLink';
import { StarRecommendation } from '@/components/experiences/facts';
import { api } from '@/lib/api';
import { getData } from '@/lib/apiHelpers';
import { byCareerName } from '@/lib/subject-context';
import { cardActionClassName, focusRing } from '@/components/home/home-ui';
import type { DiscoverySubjectSuggestion } from '@/types/discovery';
import type { SubjectHub } from '@/types/subject';
import { materialTypeStyle } from '@/components/subjects/material-type-style';
import { Button } from '@/components/ui/shadcn/button';
import { cn } from '@/components/ui/shadcn/utils';
import { getCourseReviewDiscovery, getExamExperienceDiscovery } from '@/lib/discovery-client';
import { resourceTypeLabel, shiftLabel } from '@/lib/presentation-labels';
import type { Material } from '@/types/material';
import { academicContextValue, ratingEvidence } from './MaterialComparisonEvidence';

const comparable = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('es-AR');

/** Highlight words, never HTML: query text is rendered only through React. */
export function QueryHighlight({ query, text }: { query: string; text: string }) {
  const terms = comparable(query).split(/\s+/).filter(Boolean);
  return text.split(/(\s+)/).map((word, index) =>
    terms.some((term) => comparable(word).includes(term)) ? (
      <mark
        className="rounded-sm bg-pastel-lime px-0.5 text-inherit shadow-[inset_0_-2px_0_var(--color-lime)]"
        key={index}
      >
        {word}
      </mark>
    ) : (
      word
    ),
  );
}

/** A compact comparison row with the same type palette as the materia cards. */
export function SearchResourceRow({
  material,
  query,
  href,
}: {
  material: Material;
  query: string;
  href: string;
}) {
  const { icon: Icon, tone } = materialTypeStyle(material.resourceType);
  const rating = ratingEvidence(material.starSummary);
  return (
    <article className="grid min-w-0 grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border-[1.5px] border-foreground bg-card p-3 sm:rounded-none sm:border-x-0 sm:border-t-0 sm:border-b-line sm:px-4 sm:py-3 sm:last:border-b-0">
      <span
        aria-hidden="true"
        className={cn(
          'grid size-11 shrink-0 place-items-center rounded-xl border-[1.5px] border-foreground',
          tone,
        )}
      >
        <Icon className="size-5" strokeWidth={2} />
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="text-base leading-snug font-extrabold tracking-[-0.02em] text-pretty break-words">
            <QueryHighlight query={query} text={material.title} />
          </h3>
          <span
            className={cn(
              'hidden rounded-full border border-foreground px-2 py-0.5 text-sm font-bold sm:inline-flex',
              tone,
            )}
          >
            {resourceTypeLabel(material.resourceType)}
          </span>
          <span className="sr-only sm:hidden">{resourceTypeLabel(material.resourceType)}</span>
        </div>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-sm text-muted-foreground">
          <p className="font-semibold">
            <QueryHighlight query={query} text={material.subject.name} />
          </p>
          <span aria-hidden="true">·</span>
          <dl className="contents">
            <div className="inline-flex gap-1">
              <dt className="sr-only">Ciclo lectivo</dt>
              <dd>{academicContextValue(material.academicYear)}</dd>
            </div>
            <div className="inline-flex gap-1">
              <dt className="sr-only">Profesor</dt>
              <dd>
                <span aria-hidden="true" className="mr-1.5">
                  ·
                </span>
                {academicContextValue(material.professor?.name)}
              </dd>
            </div>
            <div className="inline-flex gap-1">
              <dt className="sr-only">Turno</dt>
              <dd>
                <span aria-hidden="true" className="mr-1.5">
                  ·
                </span>
                {shiftLabel(material.shift)}
              </dd>
            </div>
          </dl>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span
            aria-label={`${material.helpfulCount} dijeron “Me sirvió”`}
            className="inline-flex items-center gap-1 font-bold sm:hidden"
          >
            <Heart aria-hidden="true" className="size-4 text-destructive" />
            {material.helpfulCount}
          </span>
          <span aria-label={rating.accessibleName} className="text-muted-foreground">
            {rating.visibleText}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <span
          aria-label={`${material.helpfulCount} dijeron “Me sirvió”`}
          className="hidden items-center gap-1 text-sm font-bold sm:inline-flex"
        >
          <Heart aria-hidden="true" className="size-4 text-destructive" />
          {material.helpfulCount}
        </span>
        <Link
          aria-label={`Vista previa de ${material.title}`}
          href={href}
          id={`search-preview-${material.id}`}
          scroll={false}
          className={cn(cardActionClassName, 'min-w-11 px-2.5')}
        >
          <span className="hidden sm:inline">Ver</span>
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </article>
  );
}

type RelatedState =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; entries: ExperienceCardEntry[] };

/** Subject-related, not a fabricated full-text search or global experience feed. */
export function RelatedExperiences({ subjectIds }: { subjectIds: string[] }) {
  const idsKey = [...new Set(subjectIds)].slice(0, 2).join(',');
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<RelatedState>({ status: 'loading' });
  useEffect(() => {
    let current = true;
    const ids = idsKey ? idsKey.split(',') : [];
    Promise.all(
      ids.map(async (subjectId) => {
        const [reviews, exams] = await Promise.all([
          getCourseReviewDiscovery({ subjectId, limit: 2, page: 1 }),
          getExamExperienceDiscovery({ subjectId, limit: 2, page: 1 }),
        ]);
        return [
          ...reviews.data.map((review) => ({ kind: 'review' as const, review })),
          ...exams.data.map((exam) => ({ kind: 'exam' as const, exam })),
        ];
      }),
    )
      .then((groups) => {
        if (current)
          setState({
            status: 'ready',
            entries: groups
              .flat()
              .sort((a, b) => {
                const date = (entry: ExperienceCardEntry) =>
                  entry.kind === 'review' ? entry.review.createdAt : entry.exam.createdAt;
                return date(b).localeCompare(date(a));
              })
              .slice(0, 3),
          });
      })
      .catch(() => {
        if (current) setState({ status: 'error' });
      });
    return () => {
      current = false;
    };
  }, [idsKey, attempt]);
  return (
    <section
      aria-labelledby="matching-experiences"
      className="min-w-0 rounded-2xl border-[1.5px] border-foreground bg-card p-4"
    >
      <h2 id="matching-experiences" className="text-xl font-extrabold tracking-[-0.03em]">
        Experiencias
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">De las materias coincidentes.</p>
      {state.status === 'loading' ? (
        <p className="mt-4 text-sm text-muted-foreground" role="status">
          Buscando experiencias…
        </p>
      ) : state.status === 'error' ? (
        <div className="mt-4 space-y-3">
          <p className="text-sm text-muted-foreground">
            No pudimos cargar las experiencias relacionadas.
          </p>
          <Button
            onClick={() => {
              setState({ status: 'loading' });
              setAttempt((value) => value + 1);
            }}
            variant="outline"
          >
            Reintentar experiencias
          </Button>
        </div>
      ) : state.entries.length ? (
        <ul className="mt-4 space-y-4">
          {state.entries.map((entry) => (
            <li key={`${entry.kind}-${entry.kind === 'review' ? entry.review.id : entry.exam.id}`}>
              <ExperienceSnippet entry={entry} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">
          Todavía no hay experiencias para estas materias.
        </p>
      )}
    </section>
  );
}

/** Search snippets keep the original author/anonymity and recommendation contracts. */
function ExperienceSnippet({ entry }: { entry: ExperienceCardEntry }) {
  const item = entry.kind === 'review' ? entry.review : entry.exam;
  const href = entry.kind === 'review' ? `/resenas/${item.id}` : `/finales/${item.id}`;
  return (
    <article className="border-b border-line pb-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <AuthorLink
            author={item.author}
            className="inline-flex min-h-11 items-center rounded-sm text-sm font-extrabold"
          />
          <p className="text-sm text-muted-foreground">
            {entry.kind === 'review' ? 'Reseña de cursada' : 'Experiencia de final'}
          </p>
        </div>
        {entry.kind === 'review' ? (
          <div aria-label="Recomendación de la cursada">
            <StarRecommendation value={entry.review.recommendation} />
          </div>
        ) : null}
      </header>
      <p className="mt-2 text-sm font-bold">{item.subject.name}</p>
      <a
        className="mt-1 block min-h-11 rounded-md py-2 text-sm leading-relaxed text-muted-foreground outline-none hover:text-link focus-visible:ring-[3px] focus-visible:ring-ring"
        href={href}
      >
        {item.excerpt ? `“${item.excerpt}”` : 'Leer la experiencia completa'}
        <span className="mt-1 block font-bold text-link">Leer completa →</span>
      </a>
    </article>
  );
}

/** A materia's public hub supplies placement and count; absent data is never inferred. */
export function MatchingSubjectCard({
  subject,
  query,
  fallbackHref,
  className,
}: {
  subject: DiscoverySubjectSuggestion;
  query: string;
  fallbackHref: string;
  className?: string;
}) {
  const [context, setContext] = useState<SubjectHub | null>(null);
  useEffect(() => {
    if (!subject.code) return;
    let current = true;
    api
      .get<SubjectHub>(`/subjects/${encodeURIComponent(subject.code)}`)
      .then((response) => {
        const hub = getData(response);
        if (
          current &&
          Array.isArray(hub?.studyPlans) &&
          typeof hub?.stats?.materialCount === 'number'
        )
          setContext(hub);
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [subject.code]);
  const placement = context ? [...context.studyPlans].sort(byCareerName)[0] : null;
  const detail = [
    ...(placement
      ? placement.year === null
        ? ['Optativa']
        : [
            `${placement.year}.º año`,
            ...(placement.semester === 0
              ? ['Anual']
              : placement.semester
                ? [`${placement.semester}.º cuatrimestre`]
                : []),
          ]
      : []),
    ...(context ? [`${context.stats.materialCount} recursos`] : []),
  ].join(' · ');
  return (
    <Link
      className={cn(
        'flex min-w-0 items-center gap-3 rounded-2xl border-[1.5px] border-foreground bg-card px-4 py-3 sm:gap-4',
        focusRing,
        className,
      )}
      href={subject.code ? `/materias/${encodeURIComponent(subject.code)}` : fallbackHref}
    >
      {subject.code ? (
        <span className="grid min-h-11 min-w-11 shrink-0 place-items-center rounded-lg border border-foreground bg-blue-tint px-2 text-sm font-extrabold text-link">
          {subject.code}
        </span>
      ) : null}
      <div className="min-w-0 flex-1">
        <h3 className="text-base leading-tight font-extrabold tracking-[-0.02em] break-words sm:text-lg">
          <QueryHighlight query={query} text={subject.name} />
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {detail || `${subject.faculty.shortName} · ${subject.faculty.university.shortName}`}
        </p>
      </div>
      <span className="hidden min-h-11 shrink-0 items-center gap-2 rounded-[10px] border-[1.5px] border-foreground bg-primary px-3 text-sm font-bold text-white sm:inline-flex">
        {subject.code ? 'Ir a la materia' : 'Ver recursos'}
        <ArrowRight aria-hidden="true" className="size-4" />
      </span>
      <ArrowRight aria-hidden="true" className="size-5 shrink-0 sm:hidden" />
    </Link>
  );
}
