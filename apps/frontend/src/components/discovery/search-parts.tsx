'use client';

import { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';
import type { ExperienceCardEntry } from '@/components/experiences/ExperienceCard';
import { AuthorLink } from '@/components/public-profile/AuthorLink';
import { StarRecommendation } from '@/components/experiences/facts';
import { materialTypeStyle } from '@/components/subjects/material-type-style';
import { Button } from '@/components/ui/shadcn/button';
import { cn } from '@/components/ui/shadcn/utils';
import { getCourseReviewDiscovery, getExamExperienceDiscovery } from '@/lib/discovery-client';
import { resourceTypeLabel, shiftLabel } from '@/lib/presentation-labels';
import type { Material } from '@/types/material';
import {
  academicContextValue,
  MaterialPreviewAction,
  ratingEvidence,
} from './MaterialComparisonEvidence';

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
    <article className="grid min-w-0 grid-cols-[44px_minmax(0,1fr)_44px] items-center gap-3 rounded-2xl border-[1.5px] border-foreground bg-card p-3 sm:grid-cols-[44px_minmax(0,1fr)_auto] sm:rounded-none sm:border-x-0 sm:border-t-0 sm:border-b-line sm:p-4 sm:last:border-b-0">
      <span
        aria-hidden="true"
        className={cn(
          'grid size-11 shrink-0 place-items-center rounded-xl border-[1.5px] border-foreground text-foreground',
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
          <span className="sr-only sm:hidden">{resourceTypeLabel(material.resourceType)}</span>
          <span
            className={cn(
              'hidden rounded-full border border-foreground px-2 py-0.5 text-sm font-bold sm:inline-flex',
              tone,
            )}
          >
            {resourceTypeLabel(material.resourceType)}
          </span>
        </div>
        <p className="mt-1 text-sm font-semibold text-muted-foreground">
          <QueryHighlight query={query} text={material.subject.name} />
        </p>
        <dl className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <div className="inline-flex gap-1">
            <dt className="sr-only">Ciclo lectivo</dt>
            <dd>{academicContextValue(material.academicYear)}</dd>
          </div>
          <div className="inline-flex gap-1">
            <dt className="sr-only">Profesor</dt>
            <dd>{academicContextValue(material.professor?.name)}</dd>
          </div>
          <div className="inline-flex gap-1">
            <dt className="sr-only">Turno</dt>
            <dd>{shiftLabel(material.shift)}</dd>
          </div>
        </dl>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold">
          <span className="inline-flex items-center gap-1.5">
            <Heart aria-hidden="true" className="size-4 text-destructive" />
            <span>{material.helpfulCount} dijeron “Me sirvió”</span>
          </span>
          <span aria-label={rating.accessibleName} className="text-muted-foreground">
            {rating.visibleText}
          </span>
        </div>
      </div>
      <MaterialPreviewAction
        className="col-start-3 w-11 gap-0 px-2 sm:w-auto sm:gap-2 sm:px-4 sm:text-sm"
        compact
        href={href}
        id={`search-preview-${material.id}`}
      />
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
