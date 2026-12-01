'use client';

import {
  ArrowLeft,
  Bookmark,
  ExternalLink,
  MapPin,
  Pencil,
  Share2,
  Star,
  Users,
  Video,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { ReportDialog } from '@/components/moderation/ReportDialog';
import { useToast } from '@/components/ui';
import { Button, ErrorState, LoadingState } from '@/components/ui/shadcn';
import { cn } from '@/components/ui/shadcn/utils';
import { loginHrefForReturnPath } from '@/lib/auth-return-path';
import {
  eventImageUrl,
  eventInterestRefusal,
  eventReviewReasonText,
  getEventFicha,
  jujuyDateParts,
  markEventInterest,
  saveEvent,
  setOrganizerFollow,
  unmarkEventInterest,
  unsaveEvent,
} from '@/lib/events-client';
import { useAuthStore } from '@/stores/authStore';
import type { EventFecha, EventFicha as Ficha } from '@/types/events';

import { dayLabel, longDayLabel } from './calendar-month';
import { TipoPill } from './EventCard';
import { EventCover } from './EventCover';

type FichaState =
  | { status: 'loading' }
  | { status: 'ready'; ficha: Ficha; key: string }
  | { status: 'unavailable' }
  | { status: 'error' };

const eyebrow = 'font-mono text-xs font-extrabold uppercase tracking-[0.08em] text-primary';
const sectionTitle = 'font-sans text-2xl font-extrabold uppercase tracking-[-0.04em]';
const textLink =
  'inline-flex min-h-11 items-center gap-2 font-sans text-sm font-bold text-link underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const NEW_TAB = { rel: 'noopener noreferrer', target: '_blank' } as const;

/** The API answers 404 for a missing or non-public evento, 400 for a malformed id. */
function isUnavailable(error: unknown) {
  const status = (error as { response?: { status?: number } } | undefined)?.response?.status;
  return status === 400 || status === 404;
}

/** «Sábado 14 de noviembre · 17:30 a 20:30», on the Jujuy clock. */
function fechaLabel({ endsAt, startsAt }: EventFecha) {
  const start = jujuyDateParts(startsAt);
  const label = `${longDayLabel(start.date)} · ${start.time}`;
  if (!endsAt) return label;
  const end = jujuyDateParts(endsAt);
  return end.date === start.date
    ? `${label} a ${end.time}`
    : `${label} al ${dayLabel(end.date)} · ${end.time}`;
}

/** This ficha with its fecha, as a link, a sign-in return path or a share. */
function fichaPath(id: string, dateId?: string) {
  const query = dateId ? `?${new URLSearchParams({ date: dateId })}` : '';
  return `/eventos/${encodeURIComponent(id)}${query}`;
}

const interestedLabel = (count: number) => `${count} ${count === 1 ? 'interesado' : 'interesados'}`;

function Flyers({ ficha }: { ficha: Ficha }) {
  return (
    <section aria-label="Flyers">
      {ficha.images.length ? (
        <ul
          className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
          tabIndex={ficha.images.length > 1 ? 0 : undefined}
        >
          {ficha.images.map((image, index) => (
            <li
              className="relative aspect-[4/5] w-full max-w-[34rem] shrink-0 snap-start overflow-hidden rounded-2xl border-[1.5px] border-foreground bg-[#EFE8DA]"
              key={image.path}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- a flyer served by the API host */}
              <img
                alt={
                  index === 0 ? `Flyer de ${ficha.title}` : `Flyer ${index + 1} de ${ficha.title}`
                }
                className="absolute inset-0 size-full object-cover"
                src={eventImageUrl(image.path)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <div className="relative aspect-[4/5] w-full max-w-[34rem] overflow-hidden rounded-2xl border-[1.5px] border-foreground">
          <EventCover category={ficha.category} className="absolute inset-0" title={ficha.title} />
        </div>
      )}
    </section>
  );
}

function ToggleButton({
  children,
  icon: Icon,
  onClick,
  pending,
  pressed,
}: {
  children: string;
  icon: typeof Star;
  onClick: () => void;
  pending: boolean;
  pressed: boolean;
}) {
  return (
    <Button
      aria-pressed={pressed}
      className={cn(pressed && 'bg-secondary text-secondary-foreground')}
      disabled={pending}
      onClick={onClick}
      variant="outline"
    >
      <Icon
        aria-hidden="true"
        className={cn('size-4', pressed && 'fill-current')}
        strokeWidth={2}
      />
      {children}
    </Button>
  );
}

function SignInToggle({
  children,
  href,
  icon: Icon,
}: {
  children: string;
  href: string;
  icon: typeof Star;
}) {
  return (
    <Button asChild variant="outline">
      <Link href={href}>
        <Icon aria-hidden="true" className="size-4" strokeWidth={2} />
        {children}
      </Link>
    </Button>
  );
}

/** Me interesa, Guardar, Compartir and the counts beside «Esta fecha». */
function FichaActions({ ficha, returnPath }: { ficha: Ficha; returnPath: string }) {
  const { addToast } = useToast();
  const [interest, setInterest] = useState({
    interested: ficha.viewer?.interested ?? false,
    count: ficha.interestCount,
  });
  const [saved, setSaved] = useState(ficha.viewer?.saved ?? false);
  const [pending, setPending] = useState<'interest' | 'save' | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const viewer = ficha.viewer;
  const signInHref = loginHrefForReturnPath(returnPath);
  const offersInterest = !ficha.isPast && !viewer?.isAuthor;

  const toggleInterest = async () => {
    const before = interest;
    setInterest({
      interested: !before.interested,
      count: before.count + (before.interested ? -1 : 1),
    });
    setPending('interest');
    setFailure(null);
    try {
      const result = before.interested
        ? await unmarkEventInterest(ficha.id)
        : await markEventInterest(ficha.id);
      setInterest({ interested: result.interested, count: result.interestCount });
    } catch (error) {
      setInterest(before);
      setFailure(
        eventInterestRefusal(error) ?? 'No pudimos guardar tu Me interesa. Probá de nuevo.',
      );
    } finally {
      setPending(null);
    }
  };

  const toggleSave = async () => {
    const before = saved;
    setSaved(!before);
    setPending('save');
    setFailure(null);
    try {
      const result = before ? await unsaveEvent(ficha.id) : await saveEvent(ficha.id);
      setSaved(result.saved);
    } catch {
      setSaved(before);
      setFailure('No pudimos actualizar Guardados. Probá de nuevo.');
    } finally {
      setPending(null);
    }
  };

  const share = async () => {
    const url = new URL(returnPath, window.location.origin).toString();
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: ficha.title, url });
      } catch (error) {
        if ((error as { name?: string } | null)?.name !== 'AbortError') {
          addToast('No se pudo compartir el link.', 'error');
        }
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      addToast('Link copiado', 'success');
    } catch {
      addToast('No se pudo copiar el link.', 'error');
    }
  };

  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-2">
        {viewer ? (
          <>
            {offersInterest ? (
              <ToggleButton
                icon={Star}
                onClick={toggleInterest}
                pending={pending === 'interest'}
                pressed={interest.interested}
              >
                Me interesa
              </ToggleButton>
            ) : null}
            <ToggleButton
              icon={Bookmark}
              onClick={toggleSave}
              pending={pending === 'save'}
              pressed={saved}
            >
              Guardar
            </ToggleButton>
          </>
        ) : (
          <>
            {offersInterest ? (
              <SignInToggle href={signInHref} icon={Star}>
                Me interesa
              </SignInToggle>
            ) : null}
            <SignInToggle href={signInHref} icon={Bookmark}>
              Guardar
            </SignInToggle>
          </>
        )}
        <Button onClick={share} variant="outline">
          <Share2 aria-hidden="true" className="size-4" strokeWidth={2} />
          Compartir
        </Button>
        {viewer?.isAuthor ? (
          <Button asChild variant="outline">
            <Link href={`/eventos/${encodeURIComponent(ficha.id)}/editar`}>
              <Pencil aria-hidden="true" className="size-4" strokeWidth={2} />
              Editar
            </Link>
          </Button>
        ) : null}
      </div>
      {failure ? (
        <p className="font-sans text-sm font-bold text-destructive-ink" role="alert">
          {failure}
        </p>
      ) : null}
      <div className="grid gap-2 border-t border-line pt-3 font-sans text-sm font-bold text-secondary-foreground">
        <p aria-live="polite" className="flex items-center gap-2">
          <Star aria-hidden="true" className="size-4 text-primary" strokeWidth={2} />
          {interestedLabel(interest.count)}
        </p>
        {ficha.capacity ? (
          <p className="flex items-center gap-2">
            <Users aria-hidden="true" className="size-4 text-primary" strokeWidth={2} />
            {`Cupo: ${ficha.capacity} lugares · informativo, lo indica el organizador`}
          </p>
        ) : null}
      </div>
      {viewer?.isAuthor ? null : (
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
          <ReportDialog
            onReported={setNotice}
            returnPath={returnPath}
            targetId={ficha.id}
            targetType="EVENT"
          />
        </div>
      )}
      <p aria-live="polite" className="font-sans text-sm text-muted-foreground">
        {notice}
      </p>
    </div>
  );
}

const AUTHOR_STATUS: Partial<Record<NonNullable<Ficha['status']>, string>> = {
  PENDING_REVIEW: 'En revisión previa: todavía no se ve en el listado.',
  HIDDEN: 'Oculto mientras se revisan los reportes.',
  REMOVED: 'Retirado: ya no se ve en el listado, el calendario ni la búsqueda.',
  REJECTED: 'Rechazado en la revisión previa: no se publicó.',
};

/** What only the author reads when their evento is not public. */
function AuthorStatusNotice({ ficha }: { ficha: Ficha }) {
  const text = ficha.status ? AUTHOR_STATUS[ficha.status] : undefined;
  if (!text) return null;
  const reason =
    ficha.status === 'PENDING_REVIEW' ? eventReviewReasonText(ficha.reviewReason) : null;
  return (
    <div
      aria-label="Estado del evento"
      className="grid gap-1 rounded-[14px] border-[1.5px] border-line bg-[#FDF0C8] p-4 font-sans text-sm text-foreground"
      role="status"
    >
      <p className="font-extrabold">{text}</p>
      {reason ? <p>{reason}</p> : null}
      {ficha.status === 'PENDING_REVIEW' ? null : ficha.status === 'REJECTED' ? (
        <p>Corregí el evento desde Editar y guardalo: vuelve a revisión previa.</p>
      ) : (
        <p>
          El motivo y cómo apelar están en{' '}
          <Link className="font-bold underline" href="/profile/me#mis-envios">
            Mis envíos
          </Link>
          .
        </p>
      )}
    </div>
  );
}

function FichaContent({ dateId, ficha }: { dateId?: string; ficha: Ficha }) {
  const returnPath = fichaPath(ficha.id, dateId);
  const price = ficha.isFree ? 'Gratis' : ficha.priceNote;
  const shownFecha = ficha.selectedDate ?? ficha.lastDate;
  const fechaHeading = ficha.isPast ? 'Ya pasó' : 'Esta fecha';

  return (
    <section className="mx-auto grid w-full max-w-[1180px] gap-6 px-3 py-7 sm:px-6 sm:py-10">
      <nav aria-label="Ruta de eventos">
        <Link className={textLink} href="/eventos">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Eventos
        </Link>
      </nav>

      <div className="grid gap-8 min-[900px]:grid-cols-[minmax(0,1fr)_22rem] min-[900px]:items-start">
        <article className="grid min-w-0 content-start gap-6">
          {ficha.viewer?.isAuthor ? <AuthorStatusNotice ficha={ficha} /> : null}
          <Flyers ficha={ficha} />
          <div className="grid gap-3">
            <div className="flex flex-wrap gap-2 font-sans text-xs font-extrabold">
              <TipoPill category={ficha.category} />
              {price ? (
                <span
                  className={cn(
                    'rounded-full px-[9px] py-[3px]',
                    ficha.isFree ? 'bg-success/12 text-success-ink' : 'bg-[#F1EEE4]',
                  )}
                >
                  {price}
                </span>
              ) : null}
              <span className="rounded-full bg-[#F1EEE4] px-[9px] py-[3px] text-secondary-foreground">
                {ficha.faculty.name}
              </span>
            </div>
            <h1 className="font-sans text-4xl font-extrabold uppercase leading-[0.92] tracking-[-0.058em] text-foreground break-words sm:text-6xl">
              {ficha.title}
            </h1>
            <p className="max-w-[72ch] whitespace-pre-wrap font-sans text-base leading-relaxed text-secondary-foreground">
              {ficha.description}
            </p>
          </div>

          <div className="grid gap-8 sm:grid-cols-2">
            {ficha.otherDates.length ? (
              <section aria-labelledby="ficha-other-dates">
                <h2 className={sectionTitle} id="ficha-other-dates">
                  Otras fechas
                </h2>
                <ul className="mt-2 divide-y divide-line">
                  {ficha.otherDates.map((other) => (
                    <li key={other.id}>
                      <Link className={textLink} href={fichaPath(ficha.id, other.id)}>
                        <time dateTime={other.startsAt}>{fechaLabel(other)}</time>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            <section aria-labelledby="ficha-organizer">
              <h2 className={sectionTitle} id="ficha-organizer">
                Quién organiza
              </h2>
              {ficha.backing ? (
                <VerifiedOrganizer
                  backing={ficha.backing}
                  canFollow={!ficha.organizerFollowUnavailable}
                  eventId={ficha.id}
                  returnPath={returnPath}
                  signedIn={!!ficha.viewer}
                />
              ) : null}
              <p className="mt-3 font-sans text-base font-extrabold">
                <Link
                  className="underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring"
                  href={`/usuarios/${encodeURIComponent(ficha.organizer.username)}`}
                >
                  {ficha.organizer.displayName || ficha.organizer.username}
                </Link>
              </p>
              {!ficha.backing ? (
                <p className="mt-1 font-sans text-sm font-semibold text-muted-foreground">
                  Publicado por la comunidad
                </p>
              ) : null}
            </section>
          </div>

          <section aria-labelledby="ficha-where">
            <h2 className={sectionTitle} id="ficha-where">
              Dónde
            </h2>
            <div className="mt-3 grid gap-1 font-sans">
              {ficha.place ? (
                <>
                  <p className="flex items-center gap-2 text-base font-extrabold">
                    <MapPin aria-hidden="true" className="size-4 text-primary" strokeWidth={2} />
                    {ficha.place}
                  </p>
                  <a
                    className={textLink}
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      `${ficha.place}, ${ficha.faculty.name}, ${ficha.faculty.universityName}`,
                    )}`}
                    {...NEW_TAB}
                  >
                    Abrir en el mapa
                    <ExternalLink aria-hidden="true" className="size-4" />
                  </a>
                </>
              ) : (
                <p className="flex items-center gap-2 text-base font-extrabold">
                  <Video aria-hidden="true" className="size-4 text-primary" strokeWidth={2} />
                  Virtual
                </p>
              )}
              {ficha.onlineUrl ? (
                <a className={textLink} href={ficha.onlineUrl} {...NEW_TAB}>
                  Abrir el link virtual
                  <ExternalLink aria-hidden="true" className="size-4" />
                </a>
              ) : null}
            </div>
          </section>
        </article>

        <aside className="grid content-start gap-4 rounded-2xl border-[1.5px] border-foreground bg-card p-5 shadow-[6px_6px_0_var(--dp-ink)] min-[900px]:sticky min-[900px]:top-24">
          <section aria-labelledby="ficha-fecha" className="grid gap-2">
            <h2 className={eyebrow} id="ficha-fecha">
              {fechaHeading}
            </h2>
            {shownFecha ? (
              <p className="font-sans text-2xl font-extrabold uppercase leading-[0.95] tracking-[-0.05em]">
                <time dateTime={shownFecha.startsAt}>{fechaLabel(shownFecha)}</time>
              </p>
            ) : null}
          </section>
          {ficha.registrationUrl && !ficha.isPast ? (
            <div className="grid gap-1">
              <Button asChild>
                <a href={ficha.registrationUrl} {...NEW_TAB}>
                  Inscribirme
                  <ExternalLink aria-hidden="true" className="size-4" />
                </a>
              </Button>
              <p className="text-center font-sans text-xs font-semibold text-muted-foreground">
                Te lleva al formulario del organizador. DevsProject no toma inscripciones.
              </p>
            </div>
          ) : null}
          <FichaActions ficha={ficha} returnPath={returnPath} />
        </aside>
      </div>
    </section>
  );
}

function VerifiedOrganizer({
  backing,
  canFollow,
  eventId,
  returnPath,
  signedIn,
}: {
  backing: NonNullable<Ficha['backing']>;
  canFollow: boolean;
  eventId: string;
  returnPath: string;
  signedIn: boolean;
}) {
  const [state, setState] = useState({
    following: backing.following,
    count: backing.followerCount,
  });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function toggle() {
    setBusy(true);
    setFailed(false);
    try {
      const { following } = await setOrganizerFollow(eventId, !state.following);
      setState((before) => ({
        following,
        count: before.count + Number(following) - Number(before.following),
      }));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mt-3 space-y-2 font-sans">
      <p className="font-extrabold">{backing.name}</p>
      <p className="text-sm text-muted-foreground">
        ✓ Organizador verificado · {backing.eventCount}{' '}
        {backing.eventCount === 1 ? 'evento' : 'eventos'} este año
        {' · '}
        {state.count} {state.count === 1 ? 'seguidor' : 'seguidores'}
      </p>
      {!canFollow ? null : signedIn ? (
        <Button
          aria-pressed={state.following}
          disabled={busy}
          onClick={() => void toggle()}
          variant="outline"
        >
          {state.following ? 'Siguiendo' : 'Seguir'}
        </Button>
      ) : (
        <Button asChild variant="outline">
          <Link href={loginHrefForReturnPath(returnPath)}>Seguir</Link>
        </Button>
      )}
      {failed ? <p role="alert">No pudimos actualizar a quién seguís. Probá de nuevo.</p> : null}
    </div>
  );
}

function UnavailableFicha() {
  return (
    <section className="mx-auto grid w-full max-w-3xl gap-5 px-3 py-12 sm:px-6 sm:py-16">
      <div className="border border-border bg-card p-6 text-center sm:p-8">
        <h1 className="font-sans text-3xl font-bold text-card-foreground">
          Este evento no está disponible
        </h1>
        <p className="mx-auto mt-3 max-w-xl font-sans leading-relaxed text-muted-foreground">
          El enlace puede no existir, o el evento ya no está publicado.
        </p>
        <Button asChild className="mt-6" variant="outline">
          <Link href="/eventos">
            <ArrowLeft aria-hidden="true" className="size-4" />
            Ver eventos
          </Link>
        </Button>
      </div>
    </section>
  );
}

/**
 * The ficha of an evento (openspec events/discovery «Ficha of an evento»):
 * flyers, «Esta fecha» or «Ya pasó», «Otras fechas», where, who organizes,
 * and Me interesa, Guardar, Compartir and Reportar. `dateId` is the fecha
 * picked in the listing, forwarded to the API as given.
 */
export function EventFicha({ dateId, id }: { dateId?: string; id: string }) {
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const isAuthLoading = useAuthStore((state) => state.isLoading);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<FichaState>({ status: 'loading' });

  useEffect(() => {
    if (isAuthLoading) return;
    let current = true;
    const key = `${userId ?? 'visitor'}:${attempt}`;
    getEventFicha(id, dateId).then(
      (ficha) => {
        if (current) setState({ status: 'ready', ficha, key });
      },
      (error: unknown) => {
        if (current) setState({ status: isUnavailable(error) ? 'unavailable' : 'error' });
      },
    );
    return () => {
      current = false;
    };
  }, [attempt, dateId, id, isAuthLoading, userId]);

  if (state.status === 'loading') {
    return (
      <section className="mx-auto w-full max-w-[1180px] px-3 py-12 sm:px-6">
        <LoadingState heading="Cargando evento" />
      </section>
    );
  }
  if (state.status === 'unavailable') return <UnavailableFicha />;
  if (state.status === 'error') {
    return (
      <section className="mx-auto w-full max-w-3xl px-3 py-12 sm:px-6">
        <ErrorState
          action={
            <Button
              onClick={() => {
                setState({ status: 'loading' });
                setAttempt((value) => value + 1);
              }}
              variant="outline"
            >
              Reintentar
            </Button>
          }
          description="Conservá este enlace e intentá nuevamente."
          heading="No pudimos cargar el evento"
        />
      </section>
    );
  }
  return <FichaContent dateId={dateId} ficha={state.ficha} key={state.key} />;
}
