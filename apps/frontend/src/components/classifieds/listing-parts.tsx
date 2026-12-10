import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CalendarDays,
  Cpu,
  Flag,
  GraduationCap,
  Info,
  MapPin,
  MessageCircle,
  Monitor,
  MoreHorizontal,
  Package,
  PlusCircle,
  Search,
  ShieldCheck,
  Tag,
} from 'lucide-react';

import { avatarSrc } from '@/components/layout/account';
import { HandNote, Illustration, cardActionClassName, focusRing } from '@/components/home/home-ui';
import { TagChips } from '@/components/tags/PublicationTags';
import { cn } from '@/components/ui/shadcn/utils';
import {
  categories,
  intents,
  modalities,
  noticePath,
  noticePhoto,
  noticePrice,
  tutoringIntent,
  type Intent,
  type Notice,
} from '@/lib/classifieds-client';
import { formatRelativeTime } from '@/lib/relative-time';

export const primaryAction = cn(
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-[1.5px] border-foreground bg-primary px-5 font-sans text-[0.9375rem] font-bold text-primary-foreground hover:bg-link',
  focusRing,
);
export const secondaryAction = cn(
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-[1.5px] border-foreground bg-card px-5 font-sans text-[0.9375rem] font-bold text-foreground hover:bg-secondary',
  focusRing,
);

/** Category chips of the concept's bar, in its order. Each is a real `category` filter. */
export const categoryChips = [
  { value: 'BOOKS', label: 'Libros', Icon: BookOpen },
  { value: 'CALCULATORS', label: 'Calculadoras', Icon: Calculator },
  { value: 'TECHNOLOGY', label: 'Tecnología', Icon: Monitor },
  { value: 'ELECTRONICS', label: 'Electrónica', Icon: Cpu },
  { value: 'UNIVERSITY', label: 'Para la facultad', Icon: GraduationCap },
  { value: 'OTHER', label: 'Otros', Icon: MoreHorizontal },
] as const;

/** Intent chips shown in Tutorías instead of categories. */
export const tutoringChips = [
  { value: 'OFFER_TUTORING', label: intents.OFFER_TUTORING, Icon: GraduationCap },
  { value: 'SEEK_TUTORING', label: intents.SEEK_TUTORING, Icon: Search },
] as const;

/** Pastel with its paired ink per intent; every pair reaches 4.5:1. */
const intentTone: Record<Intent, string> = {
  SELL: 'bg-[#FD4F8D] text-foreground',
  SEEK_ITEM: 'bg-pastel-blue text-link',
  OFFER_TUTORING: 'bg-pastel-green text-success-ink',
  SEEK_TUTORING: 'bg-pastel-orange text-orange-ink',
};

export function IntentChip({ intent }: { intent: Intent }) {
  const Icon = intent === 'SELL' ? Tag : intent === 'OFFER_TUTORING' ? GraduationCap : Search;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-[6px] px-2 py-0.5 font-sans text-xs font-extrabold uppercase tracking-[0.05em]',
        intentTone[intent],
      )}
    >
      <Icon aria-hidden="true" className="size-3" strokeWidth={2.4} />
      {intents[intent]}
    </span>
  );
}

function publishedLabel(notice: Notice) {
  return notice.createdAt ? `Publicado ${formatRelativeTime(notice.createdAt, new Date())}` : null;
}

function authorName(notice: Notice) {
  return notice.author.displayName ?? notice.author.username;
}

function AuthorAvatar({ notice, size }: { notice: Notice; size: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- avatar from an arbitrary host or /avatars
    <img
      alt=""
      className="shrink-0 rounded-full border-[1.5px] border-foreground bg-pastel-blue object-cover"
      height={size}
      loading="lazy"
      src={avatarSrc({ id: notice.authorId, avatarUrl: notice.author.avatarUrl ?? null })}
      style={{ width: size, height: size }}
      width={size}
    />
  );
}

function subjectNames(notice: Notice) {
  return notice.subjects.map(({ subject }) => subject.name);
}

/**
 * The concept's compact listing card: a square thumbnail (photo, or the author for
 * tutoring), the intent chip, title, price, one detail and the real publication time.
 * Photos come only from the public listing, so hidden notices never show theirs.
 */
export function CompactNoticeCard({ notice }: { notice: Notice }) {
  const photo = [...notice.photos].sort((a, b) => a.position - b.position)[0];
  const price = noticePrice(notice);
  const tutoring = tutoringIntent(notice.intent);
  const published = publishedLabel(notice);
  const topics = subjectNames(notice);

  return (
    <article className="flex h-full gap-3 rounded-[14px] border-[1.5px] border-foreground bg-card p-3">
      <div
        className={cn(
          'flex size-[88px] shrink-0 items-center justify-center overflow-hidden rounded-[10px] border-[1.5px] border-foreground sm:size-[102px]',
          tutoring ? 'bg-background' : 'bg-muted',
        )}
      >
        {tutoring ? (
          <AuthorAvatar notice={notice} size={72} />
        ) : photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- a photo served by the API host
          <img
            alt=""
            className="size-full object-cover"
            height={102}
            loading="lazy"
            src={noticePhoto(notice.id, photo.id)}
            width={102}
          />
        ) : (
          <Package aria-hidden="true" className="size-8 text-muted-foreground" strokeWidth={1.5} />
        )}
      </div>
      <div className="flex min-w-0 grow flex-col">
        <div>
          <IntentChip intent={notice.intent} />
        </div>
        <h3 className="mt-1.5 line-clamp-2 break-words text-balance font-sans text-[0.9375rem] font-extrabold leading-tight tracking-[-0.02em] text-foreground">
          {notice.title}
        </h3>
        {tutoring && topics.length ? (
          <p className="mt-0.5 truncate font-sans text-xs font-semibold text-muted-foreground">
            {topics.join(' · ')}
          </p>
        ) : null}
        <TagChips
          className="mt-2"
          href={tutoring ? '/clasificados?tab=tutoring' : '/clasificados?tab=items'}
          tags={notice.tags}
        />
        {price ? (
          <p
            className={cn(
              'mt-1 font-sans font-extrabold tracking-[-0.02em]',
              notice.price === null ? 'text-[0.9375rem] text-link' : 'text-lg text-foreground',
            )}
          >
            {price}
          </p>
        ) : null}
        {!tutoring && notice.category ? (
          <span className="mt-1.5 self-start rounded-[6px] bg-muted px-2 py-0.5 font-sans text-xs font-semibold text-secondary-foreground">
            {categories[notice.category]}
          </span>
        ) : null}
        {tutoring && notice.modality ? (
          <p className="mt-1 flex items-center gap-1.5 font-sans text-xs font-semibold text-secondary-foreground">
            <MapPin aria-hidden="true" className="size-3.5" strokeWidth={2} />
            {modalities[notice.modality]}
          </p>
        ) : null}
        <p className="mt-1.5 flex items-center gap-1.5 font-sans text-xs font-semibold text-muted-foreground">
          <span aria-hidden="true" className="block size-[7px] shrink-0 rounded-full bg-success" />
          <span className="truncate">
            {[published, notice.faculty.shortName].filter(Boolean).join(' · ')}
          </span>
        </p>
        <Link
          aria-label={`Ver publicación: ${notice.title}`}
          className={cn(cardActionClassName, 'mt-auto self-end')}
          href={noticePath(notice.id)}
        >
          Ver publicación
          <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={2.2} />
        </Link>
      </div>
    </article>
  );
}

/**
 * The concept's tutor card for the Tutorías view: who publishes, the title, materias,
 * price, modality and schedule. Per audit C2 it never shows stars, ratings or review
 * counts, and per C3 it shows no contact channel: the ficha asks for it on request.
 */
export function TutorCard({ notice }: { notice: Notice }) {
  const offers = notice.intent === 'OFFER_TUTORING';
  const price = noticePrice(notice);
  const topics = subjectNames(notice);
  const published = publishedLabel(notice);
  const details = [
    notice.modality ? { Icon: MapPin, text: modalities[notice.modality] } : null,
    notice.schedule ? { Icon: CalendarDays, text: notice.schedule } : null,
  ].filter((detail): detail is NonNullable<typeof detail> => detail !== null);

  return (
    <article className="flex h-full flex-col rounded-2xl border-[1.5px] border-foreground bg-card p-[18px]">
      <div>
        <IntentChip intent={notice.intent} />
      </div>
      <div className="mt-3.5 flex items-center gap-3">
        <AuthorAvatar notice={notice} size={48} />
        <div className="min-w-0">
          <p className="truncate font-sans text-[0.9375rem] font-extrabold tracking-[-0.02em] text-foreground">
            {authorName(notice)}
          </p>
          <p className="truncate font-sans text-xs font-semibold text-muted-foreground">
            {[notice.faculty.shortName, published].filter(Boolean).join(' · ')}
          </p>
        </div>
      </div>
      <h3 className="mt-3.5 break-words text-balance font-sans text-lg font-extrabold leading-tight tracking-[-0.03em] text-foreground">
        {notice.title}
      </h3>
      {topics.length ? (
        <ul aria-label="Materias" className="mt-2.5 flex flex-wrap gap-1.5">
          {topics.map((topic) => (
            <li
              className="rounded-[7px] bg-pastel-blue px-2.5 py-1 font-sans text-xs font-semibold text-link"
              key={topic}
            >
              {topic}
            </li>
          ))}
        </ul>
      ) : null}
      <TagChips className="mt-2.5" href="/clasificados?tab=tutoring" tags={notice.tags} />
      {price || details.length ? (
        <div className="mt-3.5 grid gap-2 border-t-[1.5px] border-line pt-3">
          {price ? (
            <p className="font-sans text-lg font-extrabold tracking-[-0.025em] text-foreground">
              {price}
            </p>
          ) : null}
          {details.map(({ Icon, text }) => (
            <p
              className="flex items-start gap-2 font-sans text-[0.8125rem] font-semibold text-secondary-foreground"
              key={text}
            >
              <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
              <span className="min-w-0 break-words">{text}</span>
            </p>
          ))}
        </div>
      ) : null}
      <div className="mt-auto pt-4">
        <Link
          aria-label={`${offers ? 'Ver ficha' : 'Ofrecer ayuda'}: ${notice.title}`}
          className={cn(
            offers ? cardActionClassName : primaryAction,
            'w-full rounded-[10px] text-sm',
          )}
          href={noticePath(notice.id)}
        >
          {offers ? 'Ver ficha' : 'Ofrecer ayuda'}
          <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={2.2} />
        </Link>
      </div>
    </article>
  );
}

/** «Sumate como tutor», the green card that closes the tutor grid. */
export function JoinAsTutorCard({ publishHref }: { publishHref: string }) {
  return (
    <aside
      aria-labelledby="classifieds-join-tutor"
      className="relative flex min-h-[300px] flex-col overflow-hidden rounded-2xl border-[1.5px] border-foreground bg-pastel-green p-5 pb-36"
    >
      <p className="font-sans text-xs font-extrabold uppercase tracking-[0.16em] text-success-ink">
        Sumate como tutor
      </p>
      <h3
        className="mt-2.5 text-balance font-sans text-[1.4375rem] font-extrabold leading-[1.08] tracking-[-0.035em] text-foreground"
        id="classifieds-join-tutor"
      >
        ¿Explicás bien una materia?
      </h3>
      <p className="mt-2.5 max-w-[220px] font-sans text-[0.8125rem] font-medium leading-snug text-success-ink">
        Publicá tu tutoría: materias, horarios y un precio orientativo.
      </p>
      <Link
        className={cn(primaryAction, 'relative z-10 mt-4 self-start text-sm')}
        href={publishHref}
      >
        <GraduationCap aria-hidden="true" className="size-4" strokeWidth={2.2} />
        Ofrecer tutorías
      </Link>
      <Illustration
        className="pointer-events-none absolute -bottom-2 -right-5 h-auto w-[180px]"
        name="gatoBirreteLaptop"
        sizes="180px"
      />
    </aside>
  );
}

/** «Entre estudiantes, mejor.»: safety guidance next to Todo and Compra y venta. */
export function SafetyPanel() {
  const tips = [
    {
      Icon: MessageCircle,
      text: 'Pedí el contacto y hablá directo con otro estudiante',
      tint: 'bg-[#FDEFF4]',
    },
    { Icon: ShieldCheck, text: 'Revisá el aviso antes de pedir el contacto', tint: 'bg-[#ECF2FE]' },
    { Icon: Flag, text: 'Reportá publicaciones sospechosas', tint: 'bg-[#ECF2FE]' },
  ];
  return (
    <aside
      aria-labelledby="classifieds-safety"
      className="relative overflow-hidden rounded-2xl border-[1.5px] border-foreground bg-card p-[18px] pb-4"
    >
      <h2
        className="text-balance font-sans text-xl font-extrabold tracking-[-0.03em] text-foreground"
        id="classifieds-safety"
      >
        Entre estudiantes, mejor.
      </h2>
      <ul className="mt-3.5 grid gap-2.5">
        {tips.map(({ Icon, text, tint }) => (
          <li className={cn('flex items-center gap-3 rounded-[10px] px-3 py-2.5', tint)} key={text}>
            <Icon aria-hidden="true" className="size-[18px] shrink-0 text-link" strokeWidth={2} />
            <span className="font-sans text-[0.8125rem] font-semibold leading-snug text-foreground">
              {text}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3.5 flex max-w-[200px] items-start gap-2 font-sans text-xs font-medium leading-snug text-muted-foreground">
        <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" strokeWidth={2} />
        DevsProject conecta estudiantes. No interviene en pagos ni transacciones.
      </p>
      <Illustration
        className="pointer-events-none absolute -bottom-2 -right-2.5 h-auto w-[112px]"
        name="gatoChecklist"
        sizes="112px"
      />
    </aside>
  );
}

/** «Cómo funcionan las tutorías» and the tutoring illustration, next to Tutorías. */
export function TutoringGuide() {
  const steps = [
    {
      title: 'Buscá por materia',
      text: 'O publicá lo que necesitás y que te encuentren.',
      tint: 'bg-pastel-blue',
    },
    {
      title: 'Mirá la ficha',
      text: 'Materias, horarios, modalidad y precio orientativo.',
      tint: 'bg-pastel-pink',
    },
    {
      title: 'Pedí el contacto y acuerden',
      text: 'Con tu sesión iniciada; coordinan directo entre ustedes.',
      tint: 'bg-pastel-green',
    },
  ];
  return (
    <div className="grid gap-4">
      <aside
        aria-labelledby="classifieds-tutoring-guide"
        className="rounded-2xl border-[1.5px] border-foreground bg-card p-[18px]"
      >
        <h2
          className="text-balance font-sans text-xl font-extrabold tracking-[-0.03em] text-foreground"
          id="classifieds-tutoring-guide"
        >
          Cómo funcionan las tutorías
        </h2>
        <ol className="mt-3.5 grid gap-3">
          {steps.map(({ title, text, tint }, index) => (
            <li className="flex items-start gap-3" key={title}>
              <span
                aria-hidden="true"
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-full border-[1.5px] border-foreground font-sans text-[0.8125rem] font-extrabold',
                  tint,
                )}
              >
                {index + 1}
              </span>
              <div>
                <p className="font-sans text-sm font-extrabold text-foreground">{title}</p>
                <p className="mt-0.5 font-sans text-xs font-medium leading-snug text-muted-foreground">
                  {text}
                </p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-3.5 flex items-start gap-2 font-sans text-xs font-medium leading-snug text-muted-foreground">
          <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" strokeWidth={2} />
          DevsProject conecta estudiantes. No interviene en pagos, reservas ni en lo que acuerden.
        </p>
      </aside>
      <div className="relative hidden h-[196px] overflow-hidden rounded-2xl border-[1.5px] border-foreground bg-background lg:block">
        <Illustration
          className="absolute -bottom-1.5 -left-2 h-auto w-[356px] max-w-none"
          name="heroTutoria"
          sizes="356px"
        />
        <HandNote className="absolute left-3.5 top-2.5 -rotate-3 text-left text-[1.1875rem]">
          pedir ayuda también es aprender
        </HandNote>
      </div>
    </div>
  );
}

/** The closing band: pink «¿Necesitás ayuda…?» or orange «¿No encontrás tutor…?». */
export function HelpBand({ publishHref, tutoring }: { publishHref: string; tutoring: boolean }) {
  return (
    <section
      aria-labelledby="classifieds-help"
      className={cn(
        'relative flex flex-col gap-4 overflow-hidden rounded-[18px] border-[1.5px] border-foreground p-5 sm:min-h-[100px] lg:flex-row lg:items-center lg:gap-6 lg:py-[18px] lg:pr-6',
        tutoring ? 'bg-pastel-orange lg:pl-[150px]' : 'bg-[#FECDDD] lg:pl-[196px]',
      )}
    >
      <Illustration
        className={cn(
          'pointer-events-none absolute bottom-0 hidden h-auto lg:block',
          tutoring ? 'left-5 w-[112px]' : 'left-4 w-[164px]',
        )}
        name={tutoring ? 'gatoIdea' : 'gatoBirreteLaptop'}
        sizes={tutoring ? '112px' : '164px'}
      />
      <div className="min-w-0">
        <h2
          className="text-balance font-sans text-[1.375rem] font-extrabold leading-tight tracking-[-0.035em] text-foreground sm:text-2xl"
          id="classifieds-help"
        >
          {tutoring
            ? '¿No encontrás tutor para tu materia?'
            : '¿Necesitás ayuda para entender un tema?'}
        </h2>
        <p className="mt-1.5 font-sans text-[0.90625rem] font-medium text-foreground">
          {tutoring
            ? 'Publicá lo que necesitás, por ejemplo «alguien que me explique integrales antes del parcial».'
            : 'Encontrá estudiantes que pueden explicarte, o publicá lo que necesitás.'}
        </p>
      </div>
      <div className="flex flex-wrap gap-2.5 lg:ml-auto lg:shrink-0">
        {tutoring ? (
          <Link className={primaryAction} href={publishHref}>
            <Search aria-hidden="true" className="size-4" strokeWidth={2.2} />
            Pedir ayuda
          </Link>
        ) : (
          <>
            <Link className={primaryAction} href="/clasificados?tab=tutoring&intent=OFFER_TUTORING">
              Buscar tutor
              <ArrowRight aria-hidden="true" className="size-4" strokeWidth={2.2} />
            </Link>
            <Link className={secondaryAction} href={publishHref}>
              <PlusCircle aria-hidden="true" className="size-4" strokeWidth={2.2} />
              Publicar tutoría
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
