'use client';

import Link from 'next/link';
import { materialTypeStyle } from './material-type-style';
import { ArrowRight, FileText, Heart, PencilLine, Sparkles } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';

import { MaterialPreviewDialog } from '@/components/discovery/MaterialPreviewDialog';
import { ExperienceCard, type ExperienceCardEntry } from '@/components/experiences/ExperienceCard';
import {
  cardActionClassName,
  focusRing,
  Illustration,
  SectionHeader,
} from '@/components/home/home-ui';
import { Button } from '@/components/ui/shadcn';
import { cn } from '@/components/ui/shadcn/utils';
import { getCourseReviewDiscovery, getExamExperienceDiscovery } from '@/lib/discovery-client';
import type { SummaryState } from '@/lib/use-subject-experiences-summary';
import { difficultyLabel, resourceTypeLabel } from '@/lib/presentation-labels';
import type { TopMaterial } from '@/lib/ranking-client';
import type { MaterialResourceType } from '@/types/material';

/** The six types the concept gives a tile, in its order. */
export const tileTypes = [
  'PARCIAL',
  'FINAL',
  'APUNTE',
  'RESUMEN',
  'TRABAJO_PRACTICO',
  'GUIA_EJERCICIOS',
] as const satisfies readonly MaterialResourceType[];

const styleOf = materialTypeStyle;

const numberFormatter = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });
const decimalFormatter = new Intl.NumberFormat('es-AR', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
});

/** The concept's small uppercase label of the side cards («LA MATERIA EN NÚMEROS»). */
function CardLabel({ children, id }: { children: React.ReactNode; id: string }) {
  return (
    <h2
      className="font-sans text-xs font-extrabold uppercase tracking-[0.14em] text-balance text-muted-foreground"
      id={id}
    >
      {children}
    </h2>
  );
}

const sideCard = 'rounded-2xl border-[1.5px] border-foreground bg-card p-[18px]';

/**
 * One pastel tile per material type with its count of public materials. Tiles are
 * links that set `resourceType` in the URL; the active tile links back without it.
 */
export function TypeTiles({
  active,
  counts,
  hrefFor,
}: {
  active: MaterialResourceType | null;
  counts: Partial<Record<MaterialResourceType, number>>;
  hrefFor: (type: MaterialResourceType | null) => string;
}) {
  return (
    <nav aria-label="Tipos de material" className="min-w-0">
      <ul
        className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pt-0.5 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-3 sm:overflow-visible sm:px-0 sm:pb-1 lg:grid-cols-6"
        role="list"
      >
        {tileTypes.map((type) => {
          const { icon: Icon, tone } = styleOf(type);
          const selected = active === type;
          const count = counts[type];
          return (
            <li className="shrink-0 sm:shrink" key={type}>
              <Link
                aria-current={selected ? 'true' : undefined}
                className={cn(
                  'flex min-h-11 w-max items-center gap-2 rounded-full border-[1.5px] border-foreground px-3.5 py-2 font-sans text-sm font-extrabold text-foreground transition-[transform,box-shadow] motion-safe:hover:-translate-y-px sm:grid sm:w-auto sm:grid-cols-[auto_1fr] sm:items-center sm:gap-x-2 sm:gap-y-2.5 sm:rounded-[13px] sm:px-3.5 sm:py-3',
                  tone,
                  selected && 'border-2 shadow-pop',
                  focusRing,
                )}
                href={hrefFor(selected ? null : type)}
                scroll={false}
              >
                <Icon aria-hidden="true" className="size-4 shrink-0" strokeWidth={2} />
                <span className="sm:col-span-2 sm:row-start-2">
                  {resourceTypeLabel(type, 'plural')}
                </span>
                {count !== undefined ? (
                  <span className="font-sans text-sm font-extrabold tabular-nums sm:col-start-2 sm:row-start-1 sm:justify-self-end sm:text-[1.375rem] sm:leading-none sm:tracking-[-0.03em]">
                    {numberFormatter.format(count)}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

const honorifics = new Set(['ing', 'lic', 'dr', 'dra', 'prof', 'mg', 'arq', 'cpn', 'abog']);

/** «application/pdf» → «PDF»; long or unknown MIME types are left out. */
function formatOf(fileType: string | null | undefined): string | null {
  if (!fileType) return null;
  const ext = fileType.toLowerCase().split('/').pop()?.split('.').pop() ?? '';
  if (ext === 'jpeg') return 'JPG';
  return /^[a-z0-9]{2,4}$/.test(ext) ? ext.toUpperCase() : null;
}

/** «Gómez» → «Prof. Gómez»; a name that already carries a title («Dr. Juan Pérez») stays as is. */
function professorLabel(name: string): string {
  const first = name.trim().split(/\s+/)[0]?.replace(/\./g, '').toLowerCase() ?? '';
  return honorifics.has(first) ? name : `Prof. ${name}`;
}

/** «Ciclo 2025 · Prof. Gómez · PDF», from the fields the material declares. */
function materialContext(material: MaterialCardData): string {
  return [
    material.academicYear ? `Ciclo ${material.academicYear}` : null,
    material.professor?.name ? professorLabel(material.professor.name) : null,
    formatOf(material.fileType),
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Public card data is deliberately smaller than the full material response. */
export type MaterialCardData = {
  id: string;
  title: string;
  resourceType: string;
  academicYear: number | null;
  fileType?: string | null;
  professor?: { name: string } | null;
  helpfulCount?: number;
  subject?: { code?: string | null; name: string };
};

/** Shared concept card, also used for materials on a public profile. */
export function MaterialCard({
  material,
  showSubject = false,
  onPreview,
  action,
  headerAside,
}: {
  material: MaterialCardData;
  showSubject?: boolean;
  onPreview?: () => void;
  action?: ReactNode;
  headerAside?: ReactNode;
}) {
  const { icon: Icon, tone } = styleOf(material.resourceType);
  const context = materialContext(material);
  const defaultLabel = (
    <>
      <span>Ver</span>
      <ArrowRight aria-hidden="true" className="size-4" strokeWidth={2.2} />
    </>
  );
  return (
    <article
      className={cn(
        'h-full rounded-2xl border-[1.5px] border-foreground bg-card p-4 text-card-foreground',
        showSubject ? 'row-span-5 grid grid-rows-subgrid gap-y-2' : 'flex flex-col gap-3',
      )}
    >
      <span
        data-contribution-chip
        className="flex min-h-8 items-start justify-between gap-2 self-start"
      >
        <span
          className={cn(
            'inline-flex w-fit items-center gap-1.5 rounded-full border-[1.5px] border-foreground py-1 pr-2.5 pl-2 font-sans text-sm font-bold text-foreground',
            tone,
          )}
        >
          <Icon aria-hidden="true" className="size-4" strokeWidth={2.2} />
          {resourceTypeLabel(material.resourceType)}
        </span>
        {headerAside ?? (
          <FileText aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        )}
      </span>
      <h3
        data-contribution-title
        className="font-sans text-base leading-tight font-extrabold tracking-[-0.02em] text-pretty break-words"
      >
        {material.title}
      </h3>
      {showSubject ? (
        material.subject?.code ? (
          <Link
            data-contribution-meta
            className="inline-flex min-h-11 items-center text-sm font-bold text-link hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
            href={`/materias/${encodeURIComponent(material.subject.code)}`}
          >
            {material.subject.name}
          </Link>
        ) : (
          <p data-contribution-meta className="text-sm font-bold text-link">
            {material.subject?.name}
          </p>
        )
      ) : null}
      {context || showSubject ? (
        <p className="font-sans text-sm font-semibold text-muted-foreground">{context}</p>
      ) : null}
      <div
        data-contribution-action
        className="mt-auto flex min-h-11 items-center justify-between gap-2 self-end"
      >
        {typeof material.helpfulCount === 'number' ? (
          <span className="inline-flex items-center gap-1.5 font-sans text-sm font-bold text-foreground">
            <Heart aria-hidden="true" className="size-4 text-destructive-ink" strokeWidth={2.2} />
            <span>{numberFormatter.format(material.helpfulCount)}</span>
            <span className="font-semibold text-muted-foreground">Me sirvió</span>
          </span>
        ) : (
          <span />
        )}
        {action ??
          (onPreview ? (
            <button
              aria-label={`Ver ${material.title}`}
              className={cn(cardActionClassName, 'min-h-11 text-sm')}
              type="button"
              onClick={onPreview}
            >
              {defaultLabel}
            </button>
          ) : (
            <Link
              aria-label={`Ver ${material.title}`}
              className={cn(cardActionClassName, 'min-h-11 text-sm')}
              href={`/materiales/${encodeURIComponent(material.id)}`}
            >
              {defaultLabel}
            </Link>
          ))}
      </div>
    </article>
  );
}

const topButtonId = (id: string) => `subject-top-${id}`;

/**
 * «Más útiles este cuatrimestre» (openspec reputation/rankings): the materials
 * with the most valid «Me sirvió» this cuatrimestre. Hidden when empty.
 */
export function TopMaterials({
  entries,
  subjectName,
}: {
  entries: TopMaterial[];
  subjectName: string;
}) {
  const [open, setOpen] = useState<TopMaterial['material'] | null>(null);
  if (entries.length === 0) return null;

  return (
    <section
      aria-labelledby="subject-top-materials"
      className="rounded-2xl border-[1.5px] border-foreground bg-secondary p-4 sm:p-5"
    >
      <h3
        className="flex items-center gap-2 font-sans text-lg font-extrabold text-balance text-foreground"
        id="subject-top-materials"
      >
        <Sparkles aria-hidden="true" className="size-5 text-link" strokeWidth={1.9} />
        Más útiles este cuatrimestre
      </h3>
      <ol className="mt-2 grid grid-cols-[minmax(0,1fr)] md:grid-cols-2 md:gap-x-6">
        {entries.map(({ rank, material, helpful }) => (
          <li className="flex min-h-11 items-center gap-3" key={material.id}>
            <span className="w-8 shrink-0 font-sans text-sm font-extrabold tabular-nums">
              {rank}.º
            </span>
            <button
              className={cn(
                'min-h-11 min-w-0 flex-1 truncate rounded-sm text-left font-sans text-[0.9375rem] font-bold text-foreground underline-offset-4 hover:underline',
                focusRing,
              )}
              id={topButtonId(material.id)}
              onClick={() => setOpen(material)}
              type="button"
            >
              {material.title}
              <span className="ml-2 font-sans text-sm font-semibold text-muted-foreground">
                {resourceTypeLabel(material.resourceType)}
              </span>
            </button>
            <span className="shrink-0 font-sans text-sm font-extrabold tabular-nums text-link">
              {helpful} «Me sirvió»
            </span>
          </li>
        ))}
      </ol>
      {open ? (
        <MaterialPreviewDialog
          file={open}
          focusTargetId={topButtonId(open.id)}
          onRequestClose={() => setOpen(null)}
          open
          subjectName={subjectName}
        />
      ) : null}
    </section>
  );
}

function Figure({ label, tone, value }: { label: string; tone?: 'link'; value: string }) {
  return (
    // dt comes first in the DOM, as a description list requires; the value shows on top.
    <div className="flex min-w-0 flex-col-reverse">
      <dt className="mt-1 font-sans text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          'font-sans text-2xl leading-none font-extrabold tracking-[-0.035em] tabular-nums sm:text-[1.625rem]',
          tone === 'link' ? 'text-link' : 'text-foreground',
        )}
      >
        {value}
      </dd>
    </div>
  );
}

/**
 * «La materia en números»: public materials and the experiencias summary
 * (openspec academic-community/experiences, «Materia hub summary»).
 */
export function SubjectNumbers({
  className,
  experiencesHref,
  materialCount,
  onRetry,
  state,
}: {
  className?: string;
  experiencesHref: string;
  materialCount: number;
  onRetry: () => void;
  state: SummaryState;
}) {
  const summary = state.status === 'ready' ? state.summary : null;
  return (
    <section aria-labelledby="subject-numbers" className={cn(sideCard, className)}>
      <CardLabel id="subject-numbers">La materia en números</CardLabel>
      <dl className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-3.5 sm:grid-cols-3 lg:grid-cols-2">
        <Figure label="recursos" value={numberFormatter.format(materialCount)} />
        {summary ? (
          <>
            <Figure
              label="reseñas de cursada"
              value={numberFormatter.format(summary.reviews.count)}
            />
            <Figure
              label="experiencias de final"
              value={numberFormatter.format(summary.exams.count)}
            />
            <Figure
              label={
                summary.reviews.recommendation.count > 0
                  ? `recomendación · ${numberFormatter.format(summary.reviews.recommendation.count)} ${
                      summary.reviews.recommendation.count === 1 ? 'respuesta' : 'respuestas'
                    }`
                  : 'recomendación'
              }
              value={
                summary.reviews.recommendation.average !== null
                  ? `${decimalFormatter.format(summary.reviews.recommendation.average)}/5`
                  : '—'
              }
            />
            <Figure
              label="aprobaron el final"
              value={
                summary.exams.outcomes.answered > 0
                  ? `${numberFormatter.format(summary.exams.outcomes.aprobado)} de ${numberFormatter.format(
                      summary.exams.outcomes.answered,
                    )}`
                  : '—'
              }
            />
            <Figure
              label="dificultad según reseñas"
              tone="link"
              value={
                summary.reviews.difficulty.top
                  ? difficultyLabel(summary.reviews.difficulty.top)
                  : '—'
              }
            />
          </>
        ) : null}
      </dl>
      {state.status === 'loading' ? (
        <p className="mt-3 font-sans text-sm font-semibold text-muted-foreground" role="status">
          Cargando experiencias…
        </p>
      ) : null}
      {state.status === 'error' ? (
        <div className="mt-3 flex flex-wrap items-center gap-2" role="alert">
          <p className="font-sans text-sm font-semibold text-muted-foreground">
            No pudimos cargar las experiencias de esta materia.
          </p>
          <Button onClick={onRetry} size="sm" variant="outline">
            Reintentar
          </Button>
        </div>
      ) : null}
      <Link
        className={cn(
          'mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-sm font-sans text-sm font-bold text-link hover:underline',
          focusRing,
        )}
        href={experiencesHref}
      >
        Ver experiencias
        <ArrowRight aria-hidden="true" className="size-4" strokeWidth={2.2} />
      </Link>
    </section>
  );
}

/** «Ing. Ana Gómez» → «AG». */
export function initialsOf(name: string): string {
  const words = name
    .split(/\s+/)
    .filter((word) => word && !honorifics.has(word.replace(/\./g, '').toLowerCase()));
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0).toLocaleUpperCase('es'))
    .join('');
}

const avatarTones = ['bg-pastel-blue text-link', 'bg-pastel-orange text-orange-ink'] as const;

/** «Cátedra»: the profesores linked to the materia, without scores (audit C4). */
export function Catedra({
  className,
  professors,
}: {
  className?: string;
  professors: { id: string; name: string }[];
}) {
  if (professors.length === 0) return null;
  return (
    <section aria-labelledby="subject-catedra" className={cn(sideCard, className)}>
      <CardLabel id="subject-catedra">Cátedra</CardLabel>
      <ul className="mt-2 grid" role="list">
        {professors.map((professor, index) => (
          <li key={professor.id}>
            <Link
              className={cn(
                'flex min-h-12 items-center gap-3 rounded-lg py-1 font-sans text-sm font-extrabold text-foreground hover:underline',
                focusRing,
              )}
              href={`/profesores/${encodeURIComponent(professor.id)}`}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'flex size-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-foreground font-sans text-[0.8125rem] font-extrabold',
                  avatarTones[index % avatarTones.length],
                )}
              >
                {initialsOf(professor.name)}
              </span>
              <span className="min-w-0 break-words">{professor.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The concept's pink «¿Ya la cursaste?» card with both write actions. */
export function WriteCard({ className, code }: { className?: string; code: string }) {
  const encoded = encodeURIComponent(code);
  return (
    <section
      aria-labelledby="subject-write"
      className={cn(
        'relative flex min-h-[184px] flex-col overflow-hidden rounded-2xl border-[1.5px] border-foreground bg-pastel-pink p-[18px]',
        className,
      )}
    >
      <h2
        className="max-w-[13rem] font-sans text-xl leading-[1.12] font-extrabold tracking-[-0.03em] text-balance text-foreground"
        id="subject-write"
      >
        ¿Ya la cursaste? Contá cómo te fue.
      </h2>
      <p className="mt-2 max-w-[12rem] font-sans text-[0.8125rem] leading-snug font-medium text-[#3D4459]">
        Tu reseña ayuda a la próxima camada.
      </p>
      <div className="relative z-10 mt-auto flex max-w-[13.5rem] flex-col items-start gap-2 pt-3">
        <Button asChild size="sm">
          <Link href={`/materias/${encoded}/resenar`}>
            <PencilLine aria-hidden="true" className="size-4" />
            Reseña de cursada
          </Link>
        </Button>
        <Button asChild className="bg-card" size="sm" variant="outline">
          <Link href={`/materias/${encoded}/final`}>Experiencia de final</Link>
        </Button>
      </div>
      <Illustration
        className="pointer-events-none absolute -right-2.5 -bottom-2 h-auto w-[104px]"
        name="gatoChecklist"
        sizes="104px"
      />
    </section>
  );
}

type RecentState =
  | { attempt: number; status: 'loading' }
  | { attempt: number; status: 'error' }
  | { attempt: number; entries: ExperienceCardEntry[]; status: 'ready' };

const entryDate = (entry: ExperienceCardEntry) =>
  entry.kind === 'review' ? entry.review.createdAt : entry.exam.createdAt;

/** The latest three public reseñas and finales of the materia, newest first. */
function useRecentExperiences(subjectId: string) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<RecentState & { subjectId: string }>({
    attempt: 0,
    status: 'loading',
    subjectId,
  });

  useEffect(() => {
    let current = true;
    Promise.all([
      getCourseReviewDiscovery({ limit: 3, sort: 'RECENT', subjectId }),
      getExamExperienceDiscovery({ limit: 3, subjectId }),
    ])
      .then(([reviews, exams]) => {
        if (!current) return;
        const entries: ExperienceCardEntry[] = [
          ...reviews.data.map((review) => ({ kind: 'review' as const, review })),
          ...exams.data.map((exam) => ({ exam, kind: 'exam' as const })),
        ]
          .sort((a, b) => entryDate(b).localeCompare(entryDate(a)))
          .slice(0, 3);
        setState({ attempt, entries, status: 'ready', subjectId });
      })
      .catch(() => {
        if (current) setState({ attempt, status: 'error', subjectId });
      });
    return () => {
      current = false;
    };
  }, [attempt, subjectId]);

  const fresh = state.subjectId === subjectId && state.attempt === attempt;
  return {
    retry: () => setAttempt((value) => value + 1),
    state: fresh ? state : ({ attempt, status: 'loading' } as RecentState),
  };
}

/** «Cómo les fue»: the latest experiencias as the shared card. */
export function SubjectExperiences({
  code,
  subjectId,
  total,
}: {
  code: string;
  subjectId: string;
  total: number | null;
}) {
  const { retry, state } = useRecentExperiences(subjectId);
  const [now] = useState(() => new Date());
  const href = `/experiencias/${encodeURIComponent(code)}`;

  return (
    <section aria-labelledby="subject-experiences" className="min-w-0">
      <SectionHeader
        eyebrow="Experiencias"
        id="subject-experiences"
        more={total ? { href, label: `Ver las ${numberFormatter.format(total)}` } : undefined}
        subtitle="Reseñas de cursada y experiencias de final de la comunidad."
        title="Cómo les fue"
      />
      <div className="mt-[18px]">
        {state.status === 'loading' ? (
          <p className="font-sans text-sm font-semibold text-muted-foreground" role="status">
            Cargando experiencias…
          </p>
        ) : null}
        {state.status === 'error' ? (
          <div
            className="flex flex-wrap items-center gap-3 rounded-2xl border-[1.5px] border-dashed border-foreground/40 bg-card p-4"
            role="alert"
          >
            <p className="font-sans text-sm font-semibold text-muted-foreground">
              No pudimos cargar las experiencias de esta materia.
            </p>
            <Button onClick={retry} size="sm" variant="outline">
              Reintentar
            </Button>
          </div>
        ) : null}
        {state.status === 'ready' && state.entries.length === 0 ? (
          <p className="rounded-2xl border-[1.5px] border-dashed border-foreground/40 bg-card p-4 font-sans text-sm font-semibold text-muted-foreground">
            Todavía nadie contó cómo le fue en esta materia.
          </p>
        ) : null}
        {state.status === 'ready' && state.entries.length > 0 ? (
          <ul className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3" role="list">
            {state.entries.map((entry, index) => (
              <li
                className={cn(
                  'flex',
                  index > 0 && 'hidden md:flex',
                  index > 1 && 'md:hidden xl:flex',
                )}
                key={entry.kind === 'review' ? entry.review.id : entry.exam.id}
              >
                <ExperienceCard className="w-full" entry={entry} now={now} />
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
