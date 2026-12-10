'use client';

import { TagChips } from '@/components/tags/PublicationTags';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  Info,
  MapPin,
  MessageCircle,
  Package,
  Tag,
} from 'lucide-react';
import { focusRing } from '@/components/home/home-ui';
import { avatarSrc } from '@/components/layout/account';
import { ReportDialog } from '@/components/moderation/ReportDialog';
import { Breadcrumb, Button, ErrorState, LoadingState } from '@/components/ui/shadcn';
import { cn } from '@/components/ui/shadcn/utils';
import { loginHrefForReturnPath } from '@/lib/auth-return-path';
import { getApiError } from '@/lib/apiHelpers';
import {
  categories,
  contactNotice,
  getNotice,
  listNotices,
  methods,
  modalities,
  noticePath,
  noticePhoto,
  noticePrice,
  saveNotice,
  tutoringIntent,
  type Contact,
  type Notice,
} from '@/lib/classifieds-client';
import { parseSchedule, scheduleDays, scheduleTimes } from '@/lib/classified-schedule';
import { formatRelativeTime } from '@/lib/relative-time';
import { useAuthStore } from '@/stores/authStore';
import { IntentChip, TutoringGuide, primaryAction, secondaryAction } from './listing-parts';

const SIMILAR_LIMIT = 4;
const card = 'rounded-2xl border-[1.5px] border-foreground bg-card';

const priceModeNote = { FIXED: 'precio fijo', OFFERS: 'escucho ofertas', FREE: '' } as const;

function authorName(notice: Notice) {
  return notice.author.displayName || notice.author.username;
}

function publishedText(notice: Notice, now: Date) {
  const parts: string[] = [];
  if (notice.createdAt) parts.push(formatRelativeTime(notice.createdAt, now));
  if (notice.expiresAt) {
    const days = Math.ceil((Date.parse(notice.expiresAt) - now.getTime()) / 86_400_000);
    if (days > 0) parts.push(`vence en ${days} ${days === 1 ? 'día' : 'días'}`);
  }
  return parts.join(' · ');
}

/** The photos of a public notice: the chosen one large, the rest as thumbnails. */
function Gallery({ notice }: { notice: Notice }) {
  const photos = [...notice.photos].sort((a, b) => a.position - b.position);
  const [index, setIndex] = useState(0);
  const current = photos[Math.min(index, photos.length - 1)];
  return (
    <div className="grid gap-3">
      <div className="relative overflow-hidden rounded-2xl border-[1.5px] border-foreground bg-muted shadow-[6px_6px_0_var(--foreground)]">
        <span className="absolute left-3 top-3 z-10">
          <IntentChip intent={notice.intent} />
        </span>
        {current ? (
          // eslint-disable-next-line @next/next/no-img-element -- a photo served by the API host
          <img
            alt={`Foto ${index + 1} de ${photos.length} del aviso`}
            className="aspect-[4/3] w-full object-contain"
            src={noticePhoto(notice.id, current.id)}
          />
        ) : (
          <span className="flex aspect-[4/3] items-center justify-center" role="presentation">
            <Package
              aria-hidden="true"
              className="size-16 text-muted-foreground"
              strokeWidth={1.4}
            />
          </span>
        )}
        {photos.length > 1 ? (
          <span className="absolute bottom-3 right-3 rounded-full bg-foreground px-2.5 py-1 font-sans text-xs font-bold text-background">
            {index + 1} / {photos.length}
          </span>
        ) : null}
      </div>
      {photos.length > 1 ? (
        <ul className="flex flex-wrap gap-2.5" role="list">
          {photos.map((photo, position) => (
            <li key={photo.id}>
              <button
                aria-label={`Ver foto ${position + 1}`}
                aria-pressed={position === index}
                className={cn(
                  'block size-[72px] overflow-hidden rounded-[11px] border-[1.5px] bg-muted sm:size-24',
                  position === index
                    ? 'border-[#E01F63] ring-2 ring-[#FED3DF]'
                    : 'border-foreground',
                  focusRing,
                )}
                onClick={() => setIndex(position)}
                type="button"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- a photo served by the API host */}
                <img
                  alt=""
                  className="size-full object-cover"
                  src={noticePhoto(notice.id, photo.id)}
                />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** Days by time-of-day grid for a schedule written with the form's blocks. */
function AvailabilityGrid({ schedule }: { schedule: string }) {
  const blocks = parseSchedule(schedule);
  const days = scheduleDays.filter((day) => day !== 'Dom' || blocks.days.includes('Dom'));
  return (
    <div className="overflow-x-auto">
      <table
        aria-label="Disponibilidad"
        className="w-full min-w-[480px] border-separate border-spacing-1.5"
      >
        <thead>
          <tr>
            <th className="w-16" scope="col">
              <span className="sr-only">Horario</span>
            </th>
            {days.map((day) => (
              <th
                className="font-sans text-xs font-extrabold uppercase tracking-[0.12em] text-secondary-foreground"
                key={day}
                scope="col"
              >
                {day}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {scheduleTimes.map((time) => (
            <tr key={time}>
              <th className="text-left font-sans text-sm font-semibold text-foreground" scope="row">
                {time}
              </th>
              {days.map((day) => {
                const on = blocks.days.includes(day) && blocks.times.includes(time);
                return (
                  <td
                    aria-label={`${day}, ${time}: ${on ? 'disponible' : 'no indicado'}`}
                    className={cn(
                      'h-9 rounded-[9px] border-[1.5px] text-center',
                      on
                        ? 'border-foreground bg-pastel-green text-success-ink'
                        : 'border-line bg-card',
                    )}
                    key={day}
                  >
                    {on ? (
                      <Check aria-hidden="true" className="mx-auto size-4" strokeWidth={2.4} />
                    ) : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {blocks.detail ? (
        <p className="mt-2 font-sans text-sm font-medium text-secondary-foreground">
          {blocks.detail}
        </p>
      ) : null}
    </div>
  );
}

function Schedule({ schedule }: { schedule: string }) {
  const blocks = parseSchedule(schedule);
  return blocks.days.length && blocks.times.length ? (
    <AvailabilityGrid schedule={schedule} />
  ) : (
    <p className="font-sans text-[0.9375rem] font-medium text-foreground">{schedule}</p>
  );
}

function SafetyBox() {
  const tips = [
    'Encontrate en la facultad o en un lugar público.',
    'Revisá el producto o pedí detalles antes de pagar.',
    'DevsProject no interviene en pagos: nunca pagues por adelantado a desconocidos.',
  ];
  return (
    <aside
      aria-labelledby="notice-safety"
      className="rounded-2xl border-[1.5px] border-foreground bg-pastel-lime p-[18px]"
    >
      <h2
        className="font-sans text-xs font-extrabold uppercase tracking-[0.16em] text-success-ink"
        id="notice-safety"
      >
        Entre estudiantes, mejor
      </h2>
      <ul className="mt-2.5 grid gap-2">
        {tips.map((tip) => (
          <li
            className="flex items-start gap-2 font-sans text-[0.8125rem] font-medium text-foreground"
            key={tip}
          >
            <Check
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-success-ink"
              strokeWidth={2.4}
            />
            {tip}
          </li>
        ))}
      </ul>
      <p className="mt-3 font-sans text-xs font-medium text-secondary-foreground">
        <Link className="font-bold text-link underline-offset-4 hover:underline" href="/normas">
          Ver normas
        </Link>
      </p>
    </aside>
  );
}

function AuthorCard({ notice, label }: { notice: Notice; label: string }) {
  const name = authorName(notice);
  return (
    <section aria-label={label} className={cn(card, 'flex items-center gap-3.5 p-4')}>
      {/* eslint-disable-next-line @next/next/no-img-element -- avatar from an arbitrary host or /avatars */}
      <img
        alt=""
        className="size-12 shrink-0 rounded-full border-[1.5px] border-foreground bg-pastel-blue object-cover"
        height={48}
        src={avatarSrc({ id: notice.authorId, avatarUrl: notice.author.avatarUrl ?? null })}
        width={48}
      />
      <div className="min-w-0 grow">
        <p className="truncate font-sans text-[0.9375rem] font-extrabold text-foreground">{name}</p>
        <p className="truncate font-sans text-xs font-semibold text-muted-foreground">
          {notice.faculty.name ?? notice.faculty.shortName}
        </p>
      </div>
      <Link
        aria-label={`Ver perfil de ${name}`}
        className={cn(
          'inline-flex min-h-11 shrink-0 items-center gap-1 rounded-sm px-1 font-sans text-sm font-bold text-link hover:underline',
          focusRing,
        )}
        href={`/usuarios/${encodeURIComponent(notice.author.username)}`}
      >
        Ver perfil
      </Link>
    </section>
  );
}

/** Up to four other public avisos of the same category, from the listing endpoint. */
function SimilarNotices({ notice }: { notice: Notice }) {
  const [items, setItems] = useState<Notice[] | null>(null);
  const category = notice.category;

  useEffect(() => {
    if (!category) return;
    let active = true;
    listNotices(new URLSearchParams({ tab: 'items', category }))
      .then((page) => {
        if (active)
          setItems((page.items ?? []).filter(({ id }) => id !== notice.id).slice(0, SIMILAR_LIMIT));
      })
      .catch(() => {
        if (active) setItems([]);
      });
    return () => {
      active = false;
    };
  }, [category, notice.id]);

  if (!category || !items?.length) return null;
  return (
    <section aria-labelledby="notice-similar" className="mt-12">
      <div className="flex items-end justify-between gap-4">
        <h2
          className="text-balance font-sans text-[1.625rem] font-extrabold tracking-[-0.035em] text-foreground"
          id="notice-similar"
        >
          Parecidos en Clasificados
        </h2>
        <Link
          className={cn(
            'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-sm font-sans text-sm font-bold text-link hover:underline',
            focusRing,
          )}
          href={`/clasificados?tab=items&category=${category}`}
        >
          Ver {categories[category].toLowerCase()}
          <ArrowRight aria-hidden="true" className="size-4" strokeWidth={2.2} />
        </Link>
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-3.5 lg:grid-cols-4" role="list">
        {items.map((other) => {
          const photo = [...other.photos].sort((a, b) => a.position - b.position)[0];
          return (
            <li key={other.id}>
              <Link
                className={cn('group block rounded-2xl', focusRing)}
                href={noticePath(other.id)}
              >
                <span className="relative block overflow-hidden rounded-2xl border-[1.5px] border-foreground bg-muted">
                  <span className="absolute left-2 top-2">
                    <IntentChip intent={other.intent} />
                  </span>
                  {photo ? (
                    // eslint-disable-next-line @next/next/no-img-element -- a photo served by the API host
                    <img
                      alt=""
                      className="aspect-square w-full object-cover"
                      loading="lazy"
                      src={noticePhoto(other.id, photo.id)}
                    />
                  ) : (
                    <span className="flex aspect-square items-center justify-center">
                      <Package
                        aria-hidden="true"
                        className="size-10 text-muted-foreground"
                        strokeWidth={1.4}
                      />
                    </span>
                  )}
                </span>
                <span className="mt-2 block font-sans text-sm font-extrabold text-foreground group-hover:underline">
                  {other.title}
                </span>
                {noticePrice(other) ? (
                  <span className="block font-sans text-[0.9375rem] font-extrabold text-foreground">
                    {noticePrice(other)}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function NoticeDetail({ id }: { id: string }) {
  const viewer = useAuthStore((state) => state.user?.id);
  const authLoading = useAuthStore((state) => state.isLoading);
  return (
    <NoticeDetailContent
      authLoading={authLoading}
      id={id}
      key={JSON.stringify([id, viewer])}
      viewer={viewer}
    />
  );
}

type NoticeResult =
  { status: 'loading' | 'unavailable' | 'error' } | { status: 'ready'; notice: Notice };

function NoticeDetailContent({
  id,
  viewer,
  authLoading,
}: {
  id: string;
  viewer: string | undefined;
  authLoading: boolean;
}) {
  const [result, setResult] = useState<NoticeResult>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [contact, setContact] = useState<(Contact & { viewer: string }) | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const notice = result.status === 'ready' ? result.notice : null;
  const returnPath = noticePath(id);

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    void getNotice(id)
      .then((notice) => {
        if (active) setResult({ status: 'ready', notice });
      })
      .catch((error: unknown) => {
        if (!active) return;
        const status = (error as { response?: { status?: number } } | undefined)?.response?.status;
        setResult({ status: status === 400 || status === 404 ? 'unavailable' : 'error' });
      });
    return () => {
      active = false;
    };
  }, [id, authLoading, attempt]);

  async function perform(action: () => Promise<void>) {
    setBusy(true);
    setMessage('');
    try {
      await action();
    } catch (error) {
      setMessage(getApiError(error));
    } finally {
      setBusy(false);
    }
  }

  const tutoring = notice ? tutoringIntent(notice.intent) : false;
  const crumbs = notice
    ? [
        { href: '/clasificados', label: 'Clasificados' },
        tutoring
          ? { href: '/clasificados?tab=tutoring', label: 'Tutorías' }
          : notice.category
            ? {
                href: `/clasificados?tab=items&category=${notice.category}`,
                label: categories[notice.category],
              }
            : { href: '/clasificados?tab=items', label: 'Compra y venta' },
        { label: notice.title },
      ]
    : [{ href: '/clasificados', label: 'Clasificados' }, { label: 'Aviso' }];

  const actions = notice ? (
    <div className="grid gap-2.5">
      <div className="flex gap-2.5">
        {viewer ? (
          <Button
            className={cn(primaryAction, 'grow')}
            disabled={busy || authLoading}
            onClick={() =>
              void perform(async () => {
                setContact(null);
                setContact({ ...(await contactNotice(id)), viewer });
              })
            }
          >
            <MessageCircle aria-hidden="true" className="size-4" strokeWidth={2.2} />
            Contactar
          </Button>
        ) : (
          <Link className={cn(primaryAction, 'grow')} href={loginHrefForReturnPath(returnPath)}>
            Contactar
          </Link>
        )}
        {viewer ? (
          <Button
            aria-label={notice.saved ? 'Quitar de guardados' : 'Guardar'}
            aria-pressed={notice.saved}
            className={cn(secondaryAction, 'w-12 shrink-0 px-0', notice.saved && 'bg-pastel-blue')}
            disabled={busy || authLoading}
            onClick={() =>
              void perform(async () => {
                const { saved } = await saveNotice(id, !notice.saved);
                setResult({ status: 'ready', notice: { ...notice, saved } });
              })
            }
          >
            <Bookmark
              aria-hidden="true"
              className={cn('size-5', notice.saved && 'fill-current')}
              strokeWidth={2}
            />
          </Button>
        ) : (
          <Link
            aria-label="Guardar"
            className={cn(secondaryAction, 'w-12 shrink-0 px-0')}
            href={loginHrefForReturnPath(returnPath)}
          >
            <Bookmark aria-hidden="true" className="size-5" strokeWidth={2} />
          </Link>
        )}
      </div>
      {contact && contact.viewer === viewer ? (
        <a
          className={cn(secondaryAction, 'w-full')}
          href={contact.href}
          rel="noreferrer"
          target="_blank"
        >
          Abrir {methods[contact.method]}
        </a>
      ) : null}
      <p className="font-sans text-xs font-medium leading-snug text-secondary-foreground">
        El contacto se muestra solo cuando lo pedís con tu sesión iniciada. DevsProject no
        interviene en pagos ni reservas.
      </p>
      {message ? (
        <p className="font-sans text-sm font-semibold text-foreground" role="status">
          {message}
        </p>
      ) : null}
    </div>
  ) : null;

  const report =
    notice && viewer !== notice.authorId ? (
      <div className="flex justify-center">
        <ReportDialog
          onReported={setMessage}
          returnPath={returnPath}
          targetId={id}
          targetType="CLASSIFIED"
          tags={notice.tags}
        />
      </div>
    ) : null;

  return (
    <main className="page-container grid grid-cols-1 gap-6 pb-16 pt-5 sm:pt-6">
      <Breadcrumb aria-label="Ruta" items={crumbs} />
      {result.status === 'unavailable' ? (
        <p className={cn(card, 'p-6 font-sans font-semibold')} role="alert">
          Aviso no disponible.
        </p>
      ) : null}
      {result.status === 'error' ? (
        <ErrorState
          action={
            <Button
              onClick={() => {
                setResult({ status: 'loading' });
                setAttempt((value) => value + 1);
              }}
              type="button"
              variant="outline"
            >
              Reintentar
            </Button>
          }
          heading="No pudimos cargar el aviso."
        />
      ) : null}
      {result.status === 'loading' ? <LoadingState heading="Cargando aviso…" /> : null}
      {notice && !tutoring ? (
        <>
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_390px] lg:gap-8">
            <div className="grid gap-7">
              <Gallery notice={notice} />
              <section aria-labelledby="notice-description">
                <h2
                  className="font-sans text-[1.375rem] font-extrabold tracking-[-0.03em] text-foreground"
                  id="notice-description"
                >
                  Descripción
                </h2>
                <p className="mt-2.5 max-w-[68ch] whitespace-pre-wrap break-words font-sans text-base leading-relaxed text-secondary-foreground">
                  {notice.description}
                </p>
                <TagChips className="mt-3" href="/clasificados?tab=items" tags={notice.tags} />
              </section>
            </div>
            <div className="grid gap-4">
              <article className={cn(card, 'p-5 shadow-[6px_6px_0_var(--foreground)]')}>
                {notice.category ? (
                  <span className="inline-flex rounded-[7px] bg-muted px-2.5 py-1 font-sans text-xs font-semibold text-secondary-foreground">
                    {categories[notice.category]}
                  </span>
                ) : null}
                <h1 className="mt-3 text-balance break-words font-sans text-[1.875rem] font-extrabold leading-[1.05] tracking-[-0.04em] text-foreground sm:text-[2.125rem]">
                  {notice.title}
                </h1>
                {noticePrice(notice) ? (
                  <p className="mt-3 flex items-baseline gap-2 font-sans">
                    <span className="text-[2rem] font-extrabold tracking-[-0.04em] text-foreground">
                      {noticePrice(notice)}
                    </span>
                    {notice.price !== null && notice.priceMode ? (
                      <span className="text-sm font-semibold text-secondary-foreground">
                        {priceModeNote[notice.priceMode]}
                      </span>
                    ) : null}
                  </p>
                ) : null}
                <dl className="mt-4 divide-y divide-line border-y border-line font-sans text-sm">
                  {[
                    ['Estado', notice.condition],
                    ['Categoría', notice.category && categories[notice.category]],
                    [
                      'Materia relacionada',
                      notice.subjects.map(({ subject }) => subject.name).join(', '),
                    ],
                    ['Entrega', notice.delivery],
                    ['Facultad', notice.faculty.name ?? notice.faculty.shortName],
                    ['Publicado', publishedText(notice, new Date())],
                  ].map(([label, value]) =>
                    value ? (
                      <div className="flex items-start justify-between gap-4 py-2.5" key={label}>
                        <dt className="font-medium text-secondary-foreground">{label}</dt>
                        <dd className="text-right font-bold text-foreground">{value}</dd>
                      </div>
                    ) : null,
                  )}
                </dl>
                <div className="mt-4">{actions}</div>
              </article>
              <AuthorCard label="Quién publica" notice={notice} />
              <SafetyBox />
              {report}
            </div>
          </div>
          <SimilarNotices notice={notice} />
        </>
      ) : null}
      {notice && tutoring ? (
        <>
          <article
            className={cn(
              card,
              'grid grid-cols-1 gap-6 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-center',
            )}
          >
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              {/* eslint-disable-next-line @next/next/no-img-element -- avatar from an arbitrary host or /avatars */}
              <img
                alt=""
                className="size-24 shrink-0 rounded-full border-2 border-foreground bg-pastel-blue object-cover sm:size-32"
                height={128}
                src={avatarSrc({ id: notice.authorId, avatarUrl: notice.author.avatarUrl ?? null })}
                width={128}
              />
              <div className="min-w-0">
                <IntentChip intent={notice.intent} />
                <h1 className="mt-2.5 text-balance break-words font-sans text-[2.25rem] font-extrabold leading-[1] tracking-[-0.045em] text-foreground sm:text-[3rem]">
                  {notice.title}
                  <span aria-hidden="true" className="text-orange">
                    .
                  </span>
                </h1>
                <p className="mt-2 font-sans text-base font-medium text-secondary-foreground">
                  {authorName(notice)} · {notice.faculty.name ?? notice.faculty.shortName}
                </p>
                <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 font-sans text-sm font-bold text-foreground">
                  {notice.modality ? (
                    <li className="inline-flex items-center gap-1.5">
                      <MapPin aria-hidden="true" className="size-4 text-link" strokeWidth={2} />
                      {modalities[notice.modality]}
                    </li>
                  ) : null}
                  {notice.createdAt ? (
                    <li className="inline-flex items-center gap-1.5">
                      <Tag aria-hidden="true" className="size-4 text-link" strokeWidth={2} />
                      Publicado {formatRelativeTime(notice.createdAt, new Date())}
                    </li>
                  ) : null}
                </ul>
              </div>
            </div>
            <div className="rounded-2xl border-[1.5px] border-foreground bg-background p-5">
              <p className="font-sans text-xs font-extrabold uppercase tracking-[0.16em] text-secondary-foreground">
                Precio orientativo
              </p>
              <p className="mt-1.5 font-sans text-[2rem] font-extrabold tracking-[-0.04em] text-foreground">
                {noticePrice(notice) ?? 'A convenir'}
              </p>
              <div className="mt-3">{actions}</div>
            </div>
          </article>
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_390px] lg:gap-8">
            <div className="grid grid-cols-1 gap-5">
              <section aria-labelledby="notice-about" className={cn(card, 'p-5 sm:p-6')}>
                <h2
                  className="font-sans text-[1.375rem] font-extrabold tracking-[-0.03em] text-foreground"
                  id="notice-about"
                >
                  Sobre la tutoría
                </h2>
                <p className="mt-2.5 max-w-[72ch] whitespace-pre-wrap break-words font-sans text-base leading-relaxed text-secondary-foreground">
                  {notice.description}
                </p>
                <TagChips className="mt-3" href="/clasificados?tab=tutoring" tags={notice.tags} />
              </section>
              {notice.subjects.length ? (
                <section aria-labelledby="notice-subjects" className={cn(card, 'p-5 sm:p-6')}>
                  <h2
                    className="font-sans text-[1.375rem] font-extrabold tracking-[-0.03em] text-foreground"
                    id="notice-subjects"
                  >
                    {notice.intent === 'OFFER_TUTORING'
                      ? 'Materias que enseña'
                      : 'Materias en las que busca ayuda'}
                  </h2>
                  <ul className="mt-3 divide-y divide-line">
                    {notice.subjects.map(({ subject }) => (
                      <li
                        className="flex items-center justify-between gap-4 py-2.5"
                        key={subject.id}
                      >
                        <span className="font-sans text-base font-extrabold text-foreground">
                          {subject.name}
                        </span>
                        {subject.code ? (
                          <Link
                            className={cn(
                              'inline-flex min-h-11 shrink-0 items-center gap-1 rounded-sm font-sans text-sm font-bold text-link hover:underline',
                              focusRing,
                            )}
                            href={`/materias/${encodeURIComponent(subject.code)}`}
                          >
                            Ver materia
                            <ArrowRight aria-hidden="true" className="size-4" strokeWidth={2.2} />
                          </Link>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
              {notice.schedule ? (
                <section aria-labelledby="notice-schedule" className={cn(card, 'p-5 sm:p-6')}>
                  <h2
                    className="mb-3 font-sans text-[1.375rem] font-extrabold tracking-[-0.03em] text-foreground"
                    id="notice-schedule"
                  >
                    Disponibilidad
                  </h2>
                  <Schedule schedule={notice.schedule} />
                </section>
              ) : null}
            </div>
            <div className="grid gap-4">
              <AuthorCard label="Quién publica" notice={notice} />
              <TutoringGuide />
              <p className="flex items-start gap-2 font-sans text-xs font-medium text-secondary-foreground">
                <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" strokeWidth={2} />
                Acordá el contacto directamente y elegí un lugar público y seguro.
              </p>
              {report}
            </div>
          </div>
        </>
      ) : null}
    </main>
  );
}
