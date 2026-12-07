'use client';

import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';

import type { SubjectExperiencesSummary } from '@/lib/experiences-client';
import {
  communityDifficultyLabels,
  difficultyLabel,
  examFormatLabel,
} from '@/lib/presentation-labels';
import {
  formatPromotionGradeSummary,
  formatTopSessionSentence,
  formatTypicalPreparation,
} from '@/components/experiences/format';
import { Chip } from '@/components/ui/shadcn';
import { cn } from '@/components/ui/shadcn/utils';

const numberFormatter = new Intl.NumberFormat('es-AR', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
});
const decimalFormatter = new Intl.NumberFormat('es-AR', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
});

const difficultyOrder = ['MUY_BAJA', 'BAJA', 'MEDIA', 'ALTA', 'MUY_ALTA'] as const;
const formatOrder = ['ESCRITO', 'ORAL', 'MIXTO'] as const;

type SummaryResults = SubjectExperiencesSummary['reviews']['results'];
type SummaryExams = SubjectExperiencesSummary['exams'];
const answersLabel = (count: number) =>
  `${numberFormatter.format(count)} ${count === 1 ? 'respuesta' : 'respuestas'}`;

/**
 * The four-figure header, exported so the materia hub can reuse the exact same
 * presentation (openspec academic-community/experiences).
 */
export function SummaryFigures({
  summary,
  disclosure,
}: {
  summary: SubjectExperiencesSummary;
  disclosure?: React.ReactNode;
}) {
  const { exams, reviews } = summary;
  const outcomes = exams.outcomes;
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-3 lg:grid-cols-4">
      <Figure label="reseñas de cursada" value={numberFormatter.format(reviews.count)} />
      <Figure label="experiencias de final" value={numberFormatter.format(exams.count)} />
      <Figure
        detail={
          reviews.recommendation.count > 0 ? answersLabel(reviews.recommendation.count) : undefined
        }
        label="recomendación"
        value={
          reviews.recommendation.average !== null
            ? `${decimalFormatter.format(reviews.recommendation.average)}/5`
            : '—'
        }
      />
      <Figure
        label="aprobaron"
        action={disclosure}
        value={
          outcomes.answered > 0
            ? `${numberFormatter.format(outcomes.aprobado)} de ${numberFormatter.format(
                outcomes.answered,
              )}`
            : '—'
        }
      />
    </div>
  );
}

/** Result breakdown shared by the subject summary and the detail body. */
export function CourseResultsBreakdown({ results }: { results: SummaryResults }) {
  const rows: { count: number; label: string; percent: number | null }[] = [
    { count: results.promo, label: 'Promoción', percent: results.percents?.promo ?? null },
    { count: results.regular, label: 'Regular', percent: results.percents?.regular ?? null },
    { count: results.libre, label: 'Libre', percent: results.percents?.libre ?? null },
  ];
  return (
    <section aria-label="Cómo terminó la cursada">
      <h3 className="font-sans text-sm font-extrabold text-card-foreground">
        Cómo terminó la cursada
      </h3>
      {results.answered === 0 ? (
        <p className="mt-2 font-sans text-sm font-semibold text-muted-foreground">
          Todavía nadie contó cómo le fue al terminar la cursada.
        </p>
      ) : results.percents ? (
        <div className="mt-4">
          <div
            aria-hidden="true"
            className="flex h-6 overflow-hidden rounded-sm"
            data-outcome-segments=""
          >
            {rows.map((row, index) => (
              <span
                key={row.label}
                className={['bg-[#0A3FC7]', 'bg-[#4A7BE9]', 'bg-[#90AEF1]'][index]}
                style={{ width: `${row.percent ?? 0}%` }}
              />
            ))}
          </div>
          <ul className="mt-3 grid grid-cols-3 gap-3" role="list">
            {rows.map((row) => (
              <ResultBar
                key={row.label}
                count={row.count}
                label={row.label}
                percent={row.percent ?? 0}
              />
            ))}
          </ul>
        </div>
      ) : (
        <div className="mt-2">
          <p className="font-sans text-sm font-extrabold text-card-foreground">
            {`${numberFormatter.format(results.promo)} de ${numberFormatter.format(
              results.answered,
            )} ${results.promo === 1 ? 'promocionó' : 'promocionaron'}`}
          </p>
          <ul
            className="mt-1.5 grid gap-1 font-sans text-sm font-semibold text-card-foreground"
            role="list"
          >
            {rows.map((row) => (
              <li className="flex items-baseline justify-between gap-3" key={row.label}>
                <span>{row.label}</span>
                <span>{numberFormatter.format(row.count)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-2 font-sans text-xs font-semibold text-muted-foreground">
        {results.answered > 0
          ? `${numberFormatter.format(results.answered)} contaron el resultado · `
          : ''}
        {numberFormatter.format(results.unanswered)}{' '}
        {results.unanswered === 1 ? 'prefirió no responder' : 'prefirieron no responder'}
      </p>
    </section>
  );
}

/**
 * The materia summary, presentation only (openspec
 * academic-community/experiences «Materia summary»): every threshold, mode,
 * average and percent comes already computed from the API; nothing null turns
 * into a fabricated number here.
 */
export function SubjectSummary({ summary }: { summary: SubjectExperiencesSummary }) {
  const [expanded, setExpanded] = useState(false);
  const detailId = useId();
  const { exams, reviews } = summary;
  const total = reviews.count + exams.count;
  const outcomes = exams.outcomes;

  return (
    <section
      aria-label={`Resumen de experiencias de ${summary.subject.name}`}
      className="overflow-hidden rounded-xl border-[1.5px] border-foreground bg-card"
    >
      <header className="px-4 pt-4 sm:px-6 sm:pt-6">
        <h2 className="max-lg:sr-only font-sans text-2xl font-extrabold tracking-[-0.02em] text-card-foreground">
          Resumen de {numberFormatter.format(total)} experiencias
        </h2>
        <div className="lg:mt-4">
          <SummaryFigures
            summary={summary}
            disclosure={
              <button
                aria-controls={detailId}
                aria-expanded={expanded}
                aria-label={expanded ? 'Ver menos' : 'Ver dificultad y datos del final'}
                className="absolute inset-0 rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring lg:hidden"
                onClick={() => setExpanded(!expanded)}
                type="button"
              >
                <ChevronDown
                  aria-hidden="true"
                  className={cn(
                    'absolute bottom-3 right-3 size-4 text-link',
                    expanded && 'rotate-180',
                  )}
                />
              </button>
            }
          />
        </div>
      </header>

      <div className="grid gap-6 px-4 py-5 sm:px-6 lg:grid-cols-[1.4fr_1.2fr_1fr]">
        <div>
          <CourseResultsBreakdown results={reviews.results} />
        </div>

        <div className={cn('lg:contents', expanded ? 'contents' : 'hidden')} id={detailId}>
          <section aria-label="Dificultad de la cursada">
            <h3 className="font-sans text-sm font-extrabold text-card-foreground">
              Dificultad de la cursada
            </h3>
            <ul className="mt-4 grid h-36 grid-cols-5 items-end gap-2" role="list">
              {difficultyOrder.map((level) => (
                <CountBar
                  count={reviews.difficulty.counts[level]}
                  highlight={reviews.difficulty.top === level}
                  key={level}
                  label={communityDifficultyLabels[level]}
                  max={Math.max(1, ...Object.values(reviews.difficulty.counts))}
                  vertical
                />
              ))}
            </ul>
            <p className="mt-2 font-sans text-xs font-semibold text-muted-foreground">
              {reviews.difficulty.top
                ? `La más elegida: ${difficultyLabel(reviews.difficulty.top)}`
                : 'Todavía no hay suficientes respuestas para nombrar una.'}
              {` · ${numberFormatter.format(reviews.difficulty.unanswered)} ${
                reviews.difficulty.unanswered === 1 ? 'no la indicó' : 'no la indicaron'
              }`}
            </p>
            <PromotionGradeLine grade={reviews.promotionGrade} />
          </section>

          <section aria-label="El final" className="lg:border-l lg:border-line lg:pl-6">
            <h3 className="font-sans text-sm font-extrabold text-card-foreground">El final</h3>
            <ul className="mt-2 flex flex-wrap gap-2" role="list">
              {formatOrder.map((format) => (
                <CountBar
                  count={exams.formats.counts[format]}
                  highlight={exams.formats.top === format}
                  key={format}
                  label={examFormatLabel(format)}
                  max={exams.count}
                />
              ))}
            </ul>

            <dl className="mt-4 grid gap-2 font-sans text-sm font-semibold text-card-foreground">
              <SummaryMetric
                label="Aprobación"
                value={
                  outcomes.answered > 0
                    ? `aprobaron ${numberFormatter.format(outcomes.aprobado)} de ${numberFormatter.format(outcomes.answered)}`
                    : 'sin datos declarados'
                }
              />
              {outcomes.undeclared > 0 ? (
                <SummaryMetric
                  label="Sin declarar"
                  value={`${numberFormatter.format(outcomes.undeclared)} sin resultado declarado`}
                />
              ) : null}
              <SummaryMetric
                label="Teoría"
                value={
                  exams.theory.average !== null
                    ? `${decimalFormatter.format(exams.theory.average)}/5 · ${answersLabel(exams.theory.count)}`
                    : `${answersLabel(exams.theory.count)}`
                }
              />
              <SummaryMetric
                label="Práctica"
                value={
                  exams.practice.average !== null
                    ? `${decimalFormatter.format(exams.practice.average)}/5 · ${answersLabel(exams.practice.count)}`
                    : `${answersLabel(exams.practice.count)}`
                }
              />
              {exams.topSession ? null : (
                <SummaryMetric label="Mesa más comentada" value="sin suficientes respuestas" />
              )}
              <SummaryMetric
                label="Nota promedio"
                value={
                  exams.grade.average !== null
                    ? `${decimalFormatter.format(exams.grade.average)} · ${numberFormatter.format(exams.grade.count)} notas`
                    : `${numberFormatter.format(exams.grade.count)} notas`
                }
              />
              <TypicalPreparation preparation={exams.preparation} />
            </dl>
            <TopSessionLine topSession={exams.topSession} />
            <TopExamTopics topics={exams.topics} />
          </section>
        </div>
      </div>
    </section>
  );
}

/** «Nota de promoción · …», shared by the summary and the reseña panel. */
export function PromotionGradeLine({
  grade,
}: {
  grade: SubjectExperiencesSummary['reviews']['promotionGrade'];
}) {
  const text = formatPromotionGradeSummary(grade);
  return text ? (
    <p className="mt-3 font-sans text-sm font-extrabold text-card-foreground">{text}</p>
  ) : null;
}

/** The mesa más comentada sentence, with the medians that cleared their minimum. */
export function TopSessionLine({ topSession }: { topSession: SummaryExams['topSession'] }) {
  return topSession ? (
    <p className="mt-3 font-sans text-sm font-semibold text-card-foreground">
      {formatTopSessionSentence(topSession)}
    </p>
  ) : null;
}

/** «Preparación típica» as a metric row; nothing when neither median exists. */
export function TypicalPreparation({ preparation }: { preparation: SummaryExams['preparation'] }) {
  const text = formatTypicalPreparation(preparation);
  return text ? <SummaryMetric label="Preparación típica" value={text} /> : null;
}

/** «Temas que más toman»: up to five, most mentioned first, as the API orders them. */
export function TopExamTopics({ topics }: { topics: SummaryExams['topics'] }) {
  if (topics.length === 0) return null;
  return (
    <div className="mt-4">
      <h4 className="font-sans text-sm font-extrabold text-card-foreground">Temas que más toman</h4>
      <ul aria-label="Temas que más toman" className="mt-2 flex flex-wrap gap-1.5" role="list">
        {topics.map(({ topic }) => (
          <li key={topic}>
            <Chip tone="neutral">{topic}</Chip>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Figure({
  detail,
  label,
  value,
  action,
}: {
  detail?: string;
  label: string;
  value: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="relative min-w-0 rounded-xl border border-foreground bg-background p-3 sm:p-4">
      <p className="font-sans text-2xl font-extrabold sm:text-[1.75rem] leading-none tracking-[-0.03em] text-card-foreground">
        {value}
      </p>
      {action}
      <p className="mt-1 font-sans text-xs font-semibold leading-tight text-muted-foreground sm:text-sm">
        {label}
        {detail ? ` · ${detail}` : ''}
      </p>
    </div>
  );
}

function ResultBar({ count, label, percent }: { count: number; label: string; percent: number }) {
  return (
    <li className="min-w-0">
      <span className="font-sans text-sm font-bold text-card-foreground">{label}</span>
      <span
        aria-label={`${label}: ${percent}%`}
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={percent}
        className="sr-only"
        role="meter"
      >
        <span className="block h-2 rounded-full bg-primary" style={{ width: `${percent}%` }} />
      </span>
      <span className="mt-1 block font-sans text-lg font-extrabold text-card-foreground">
        {percent}% · {numberFormatter.format(count)}
      </span>
    </li>
  );
}

function CountBar({
  count,
  highlight,
  label,
  max,
  vertical = false,
}: {
  count: number;
  highlight: boolean;
  label: string;
  max: number;
  vertical?: boolean;
}) {
  // Zero stays a real zero: widths are only diagram proportions, never
  // fabricated percentages, and the meter always reports a valid range.
  const width = max > 0 ? Math.round((count / max) * 100) : 0;
  return (
    <li
      className={
        vertical
          ? 'flex h-full min-w-0 flex-col items-center justify-end gap-2'
          : 'flex items-center justify-between gap-3 rounded-md bg-muted px-3 py-2'
      }
    >
      <span
        className={cn(
          'whitespace-nowrap font-sans text-sm font-semibold',
          vertical && 'order-3 text-xs',
          highlight ? 'text-card-foreground' : 'text-muted-foreground',
        )}
      >
        {label}
      </span>
      <span
        aria-label={`${label}: ${count}`}
        aria-valuemax={Math.max(max, 1)}
        aria-valuemin={0}
        aria-valuenow={count}
        className={
          vertical
            ? 'order-2 flex w-full flex-1 items-end justify-center border-b border-line'
            : 'sr-only'
        }
        role="meter"
      >
        <span
          className={cn('block w-6 rounded-t-sm', highlight ? 'bg-primary' : 'bg-link')}
          style={{ height: `${width}%`, width: `${count === 0 ? 0 : 100}%`, maxWidth: '1.5rem' }}
        />
      </span>
      <span className="order-1 font-sans text-sm font-bold text-card-foreground">
        {numberFormatter.format(count)}
      </span>
    </li>
  );
}

export function SummaryMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="font-sans text-sm font-semibold text-muted-foreground">{label}</dt>
      <dd className="text-right font-sans text-sm font-extrabold text-card-foreground">{value}</dd>
    </div>
  );
}
