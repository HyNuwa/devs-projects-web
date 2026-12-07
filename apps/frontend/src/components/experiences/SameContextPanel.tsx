import Link from 'next/link';

import { AnonymousMark } from '@/components/experiences/AnonymousMark';
import type { ExperienceCardEntry } from '@/components/experiences/ExperienceCard';
import { StarRecommendation } from '@/components/experiences/facts';
import { avatarSrc } from '@/components/layout/account';
import { AuthorLink } from '@/components/public-profile/AuthorLink';
import type { CourseReviewRelated, ExamExperienceRelated } from '@/lib/experiences-client';
import { examFormatLabel, examPeriodLabel, shiftLabel } from '@/lib/presentation-labels';

type SameContextPanelProps =
  | { code?: string | null; kind: 'review'; now?: Date; related: CourseReviewRelated }
  | { code?: string | null; kind: 'exam'; now?: Date; related: ExamExperienceRelated };

const EMPTY_COPY = 'Todavía no hay otras experiencias públicas con este contexto.';

/** A linked, single-quote related item, not another full discovery card. */
function RelatedExperienceItem({ entry }: { entry: ExperienceCardEntry }) {
  const item = entry.kind === 'review' ? entry.review : entry.exam;
  const context =
    entry.kind === 'review'
      ? [
          entry.review.shift !== 'NO_INDICO' ? shiftLabel(entry.review.shift) : null,
          entry.review.professor?.name ?? entry.review.professorName,
          entry.review.academicYear,
        ]
      : [examPeriodLabel(entry.exam.session), examFormatLabel(entry.exam.format), entry.exam.year];
  const href = entry.kind === 'review' ? `/resenas/${item.id}` : `/finales/${item.id}`;
  return (
    <article className="relative min-w-0 border-t border-line py-2">
      <Link
        aria-label={`Leer experiencia de ${item.author.username}`}
        className="absolute inset-0 rounded-md outline-none hover:bg-secondary/40 focus-visible:ring-[3px] focus-visible:ring-ring"
        href={href}
      />
      <div className="pointer-events-none relative flex items-center gap-2">
        {item.author.id ? (
          // eslint-disable-next-line @next/next/no-img-element -- existing public avatar source
          <img
            alt=""
            className="size-8 shrink-0 rounded-full border-[1.5px] border-foreground object-cover"
            height={32}
            src={avatarSrc({
              id: item.author.id,
              avatarUrl: item.author.avatarUrl ?? null,
              avatarCat: item.author.avatarCat,
            })}
            width={32}
          />
        ) : (
          <AnonymousMark className="size-8 [&_svg]:size-4" />
        )}
        <p className="flex min-w-0 flex-1 items-center gap-2 text-sm">
          <AuthorLink
            author={item.author}
            className="pointer-events-auto relative z-10 inline-flex min-h-11 min-w-11 max-w-[45%] shrink-0 items-center truncate font-extrabold focus-visible:ring-[3px] focus-visible:ring-ring"
          />
          <span className="truncate text-muted-foreground">
            {context.filter(Boolean).join(' · ')}
          </span>
        </p>
        {entry.kind === 'review' ? (
          <span className="shrink-0">
            <StarRecommendation value={entry.review.recommendation} />
          </span>
        ) : null}
      </div>
      {item.excerpt ? (
        <p className="pointer-events-none relative truncate text-sm leading-relaxed text-secondary-foreground">
          “{item.excerpt}”
        </p>
      ) : null}
    </article>
  );
}

function contextSubtitle(props: SameContextPanelProps): string | null {
  if (props.kind === 'review') {
    const context = props.related.sharedContext;
    if (context === null) return null;
    return [context.shift ? shiftLabel(context.shift) : null, context.professor?.name ?? null]
      .filter(Boolean)
      .join(' · ');
  }
  const context = props.related.sharedContext;
  return [
    context.session ? examPeriodLabel(context.session) : null,
    examFormatLabel(context.format),
  ]
    .filter(Boolean)
    .join(' · ');
}

/**
 * «Con el mismo contexto» — up to three public experiences sharing the
 * source record's declared context. A null review context hides the panel;
 * a non-null context with no items shows the honest empty copy.
 */
export function SameContextPanel(props: SameContextPanelProps) {
  const subtitle = contextSubtitle(props);
  if (props.kind === 'review' && props.related.sharedContext === null) return null;

  const items = props.related.items.slice(0, 3);

  return (
    <section className="min-w-0 rounded-xl border-[1.5px] border-line bg-card px-5 py-4">
      <h2 className="font-sans text-lg font-extrabold leading-tight text-foreground">
        Con el mismo contexto
      </h2>
      {subtitle ? (
        <p className="mt-1 font-sans text-sm font-semibold text-muted-foreground">{subtitle}</p>
      ) : null}
      {items.length === 0 ? (
        <p className="mt-3 font-sans text-sm font-semibold text-muted-foreground">{EMPTY_COPY}</p>
      ) : (
        <div className="mt-3 grid min-w-0">
          {items.map((item) => (
            <RelatedExperienceItem
              entry={
                props.kind === 'review'
                  ? { kind: 'review', review: item as CourseReviewRelated['items'][number] }
                  : { kind: 'exam', exam: item as ExamExperienceRelated['items'][number] }
              }
              key={item.id}
            />
          ))}
        </div>
      )}
      {props.code ? (
        <Link
          className="mt-4 inline-flex min-h-11 items-center font-sans text-sm font-bold text-primary underline-offset-4 hover:underline"
          href={`/experiencias/${encodeURIComponent(props.code)}`}
        >
          Ver todas las experiencias
        </Link>
      ) : null}
    </section>
  );
}
