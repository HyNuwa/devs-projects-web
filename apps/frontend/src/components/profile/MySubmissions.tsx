'use client';

import {
  CircleCheck,
  CircleSlash,
  Clock,
  EyeOff,
  LoaderCircle,
  Pencil,
  RotateCcw,
  Undo2,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { Button, EmptyState, ErrorState, FieldError, LoadingState } from '@/components/ui/shadcn';
import { spaceControl } from './SpaceTabs';
import { cn } from '@/components/ui/shadcn/utils';
import { getApiError } from '@/lib/apiHelpers';
import {
  deleteNotice,
  intents,
  noticePath,
  noticeReviewReason,
  setNoticeAvailability,
  tutoringIntent,
} from '@/lib/classifieds-client';
import { EVENT_TIME_ZONE, eventReviewReasonText } from '@/lib/events-client';
import {
  getMySubmissions,
  type PublicationStatus,
  resubmit,
  type Submission,
} from '@/lib/submissions-client';
import { useAccountRestriction } from '@/hooks/useAccountRestriction';
import { AppealForm, AppealOutcome } from './AppealForm';
import { MySanctions } from './MySanctions';
import { MyCorrectionSuggestions } from '@/components/corrections/MyCorrectionSuggestions';

const STATUS: Record<
  PublicationStatus,
  { label: string; icon: LucideIcon; tone: string; explanation?: string }
> = {
  PUBLISHED: { label: 'Publicado', icon: CircleCheck, tone: 'bg-success/12 text-success-ink' },
  PENDING_REVIEW: {
    label: 'En revisión previa',
    icon: Clock,
    tone: 'bg-accent/30 text-accent-foreground',
    explanation:
      'Moderación lo revisa antes de publicarlo. Te avisamos acá cuando haya una decisión.',
  },
  HIDDEN: {
    label: 'Oculto mientras se revisa',
    icon: EyeOff,
    tone: 'bg-muted text-foreground',
    explanation:
      'Lo reportaron y está oculto mientras moderación lo revisa. Es temporal: si nadie lo revisa en 7 días vuelve a verse, y no se descuentan puntos.',
  },
  REJECTED: {
    label: 'Rechazado',
    icon: CircleSlash,
    tone: 'bg-destructive/10 text-destructive-ink',
    explanation: 'No se publicó. Podés corregirlo y reenviarlo.',
  },
  REMOVED: {
    label: 'Retirado',
    icon: Undo2,
    tone: 'bg-destructive/10 text-destructive-ink',
    explanation: 'Moderación lo sacó de la vista pública.',
  },
};

const TYPE_LABEL: Record<Submission['type'], string> = {
  MATERIAL: 'Material',
  COURSE_REVIEW: 'Reseña de cursada',
  EXAM_EXPERIENCE: 'Experiencia de final',
  EVENT: 'Evento',
  CLASSIFIED: 'Aviso de Clasificados',
};

const dateFormat = new Intl.DateTimeFormat('es-AR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** A rejected evento is resubmitted by saving an edit of it. */
const EVENT_REJECTED_EXPLANATION =
  'No se publicó. Podés corregirlo: al guardar los cambios vuelve a revisión previa.';

const fechaParts = new Intl.DateTimeFormat('es-AR', {
  timeZone: EVENT_TIME_ZONE,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** «sáb 5 dic · 17:30», on the Jujuy clock. */
function fechaLabel(instant: string) {
  const parts = fechaParts.formatToParts(new Date(instant));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((entry) => entry.type === type)?.value ?? '';
  return `${part('weekday')} ${part('day')} ${part('month')} · ${part('hour')}:${part('minute')}`;
}

/** What the author reads as the reason: revisión previa gives a code, moderation a text. */
function reasonOf(submission: Submission) {
  if (!submission.reason) return null;
  if (submission.type === 'EVENT' && submission.status === 'PENDING_REVIEW') {
    return {
      label: 'Por qué: ',
      text: eventReviewReasonText(submission.reason) ?? submission.reason,
    };
  }
  if (submission.type === 'CLASSIFIED' && submission.status === 'PENDING_REVIEW') {
    return { label: 'Por qué: ', text: noticeReviewReason(submission.reason) };
  }
  return { label: 'Motivo de moderación: ', text: submission.reason };
}

function publicHref(submission: Submission) {
  if (submission.status !== 'PUBLISHED') return null;
  if (submission.type === 'MATERIAL') return `/materiales/${submission.id}`;
  if (submission.type === 'EVENT') return `/eventos/${submission.id}`;
  if (submission.type === 'CLASSIFIED')
    return submission.classified?.availability === 'ACTIVE' &&
      Date.parse(submission.classified.expiresAt) > Date.now()
      ? noticePath(submission.id)
      : null;
  return `${submission.type === 'COURSE_REVIEW' ? '/resenas' : '/finales'}/${submission.id}`;
}

function editHref(submission: Submission) {
  if (submission.type === 'CLASSIFIED') return `${noticePath(submission.id)}/editar`;
  if (submission.type === 'EVENT' || !submission.subject) {
    return `/eventos/${encodeURIComponent(submission.id)}/editar`;
  }
  const subject = submission.subject.code ?? submission.subject.id;
  const form = submission.type === 'COURSE_REVIEW' ? 'resenar' : 'final';
  return `/materias/${encodeURIComponent(subject)}/${form}?editar=${encodeURIComponent(submission.id)}`;
}

function ResubmitMaterial({ id, onDone }: { id: string; onDone: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { blocked: restricted, message: restrictionMessage } = useAccountRestriction();
  const [isSending, setIsSending] = useState(false);
  const inputId = `resubmit-file-${id}`;

  const send = async () => {
    setError(null);
    setIsSending(true);
    try {
      await resubmit('MATERIAL', id, file);
      onDone();
    } catch (sendError) {
      setError(getApiError(sendError));
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
      <div className="grid gap-1">
        <label className="text-sm font-semibold" htmlFor={inputId}>
          Archivo corregido (opcional)
        </label>
        <input
          className="text-sm file:mr-3 file:rounded-md file:border-[1.5px] file:border-line file:bg-card file:px-3 file:py-2 file:font-semibold"
          id={inputId}
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          type="file"
        />
      </div>
      <Button disabled={isSending || restricted} onClick={send} size="sm">
        {isSending ? (
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
        ) : (
          <RotateCcw aria-hidden="true" className="size-4" />
        )}
        Reenviar a revisión
      </Button>
      <FieldError className="sm:col-span-2">{error}</FieldError>
      {restrictionMessage ? (
        <p className="text-sm font-semibold text-destructive-ink sm:col-span-2">
          {restrictionMessage}
        </p>
      ) : null}
    </div>
  );
}

function ClassifiedControls({
  submission,
  onChanged,
}: {
  submission: Submission;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [now] = useState(Date.now);
  const { blocked } = useAccountRestriction();
  const notice = submission.classified;
  if (!notice) return null;
  const expired = Date.parse(notice.expiresAt) <= now;
  const state =
    notice.availability === 'SOLD'
      ? 'Vendido'
      : notice.availability === 'PAUSED'
        ? 'Pausado'
        : expired
          ? 'Vencido'
          : 'Activo';
  const renewTutoring =
    tutoringIntent(notice.intent) && expired && notice.availability === 'ACTIVE';
  async function change(action: 'pause' | 'renew' | 'sell' | 'delete') {
    if (action === 'delete' && !window.confirm('¿Eliminar este aviso?')) return;
    setBusy(true);
    setError('');
    try {
      if (action === 'delete') await deleteNotice(submission.id);
      else await setNoticeAvailability(submission.id, action);
      onChanged();
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid gap-2">
      <p className="text-sm font-semibold">
        {intents[notice.intent]} · {state}
      </p>
      {renewTutoring ? (
        <p role="status" className="text-sm">
          Tu aviso de tutoría llegó a los 30 días. Confirmá si sigue vigente para publicarlo otros
          30 días.
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {submission.status === 'PUBLISHED' || submission.status === 'PENDING_REVIEW' ? (
          <Button size="sm" variant="outline" asChild>
            <Link href={editHref(submission)}>Editar</Link>
          </Button>
        ) : null}
        {notice.availability === 'ACTIVE' && !expired ? (
          <Button
            size="sm"
            variant="outline"
            disabled={busy || blocked}
            onClick={() => void change('pause')}
          >
            Pausar
          </Button>
        ) : null}
        {notice.availability !== 'SOLD' ? (
          <Button
            size="sm"
            variant="outline"
            disabled={busy || blocked}
            onClick={() => void change('renew')}
          >
            {renewTutoring ? 'Confirmar y renovar' : 'Renovar'}
          </Button>
        ) : null}
        {notice.intent === 'SELL' && notice.availability !== 'SOLD' ? (
          <Button
            size="sm"
            variant="outline"
            disabled={busy || blocked}
            onClick={() => void change('sell')}
          >
            Marcar vendido
          </Button>
        ) : null}
        <Button size="sm" variant="outline" disabled={busy} onClick={() => void change('delete')}>
          Eliminar
        </Button>
      </div>
      {error ? <p role="alert">{error}</p> : null}
    </div>
  );
}

function SubmissionItem({
  onChanged,
  submission,
}: {
  onChanged: () => void;
  submission: Submission;
}) {
  const status = STATUS[submission.status];
  const StatusIcon = status.icon;
  const href = publicHref(submission);
  const title =
    submission.type === 'MATERIAL'
      ? submission.title
      : `${submission.title}${submission.isAnonymous ? ' · anónima' : ''}`;
  const date = dateFormat.format(new Date(submission.statusChangedAt));
  const explanation =
    submission.type === 'EVENT' && submission.status === 'REJECTED'
      ? EVENT_REJECTED_EXPLANATION
      : status.explanation;
  const reason = reasonOf(submission);

  return (
    <li className="grid gap-3 rounded-xl border-[1.5px] border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold uppercase tracking-[0.12em] text-muted-foreground">
            {TYPE_LABEL[submission.type]}
            {submission.subject ? ` · ${submission.subject.name}` : null}
          </p>
          <h3 className="mt-1 text-lg font-extrabold tracking-[-0.02em]">
            {href ? (
              <Link className="hover:text-link" href={href}>
                {title}
              </Link>
            ) : (
              title
            )}
          </h3>
        </div>
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-sm font-extrabold',
            status.tone,
          )}
        >
          <StatusIcon aria-hidden="true" className="size-3.5" />
          {status.label}
        </span>
      </div>

      {submission.event ? (
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm font-semibold text-secondary-foreground">
          <span>
            {submission.event.firstUpcomingAt
              ? `Próxima fecha: ${fechaLabel(submission.event.firstUpcomingAt)}`
              : 'Ya pasó'}
          </span>
          <span>
            {`${submission.event.interestCount} ${submission.event.interestCount === 1 ? 'interesado' : 'interesados'}`}
          </span>
        </p>
      ) : null}
      {submission.classified ? (
        <ClassifiedControls submission={submission} onChanged={onChanged} />
      ) : null}
      {explanation ? <p className="text-sm text-muted-foreground">{explanation}</p> : null}
      {reason ? (
        <blockquote className="rounded-lg border-l-4 border-foreground/20 bg-muted px-3 py-2 text-sm">
          <span className="font-semibold">{reason.label}</span>
          {reason.text}
        </blockquote>
      ) : null}
      <p className="text-sm text-muted-foreground">Actualizado el {date}</p>

      {submission.status === 'REMOVED' && submission.retiro ? (
        submission.retiro.appeal ? (
          <AppealOutcome
            answer={submission.retiro.appeal.answer}
            status={submission.retiro.appeal.status}
          />
        ) : submission.retiro.appealable ? (
          <AppealForm
            deadline={submission.retiro.appealDeadline}
            onDone={onChanged}
            target={{ kind: 'RETIRO', caseId: submission.retiro.caseId }}
          />
        ) : null
      ) : null}

      {submission.canResubmit ? (
        submission.type === 'MATERIAL' ? (
          <ResubmitMaterial id={submission.id} onDone={onChanged} />
        ) : (
          <div>
            <Button asChild size="sm" variant="outline">
              <Link href={editHref(submission)}>
                <Pencil aria-hidden="true" className="size-4" />
                Editar y reenviar
              </Link>
            </Button>
          </div>
        )
      ) : null}

      {submission.type === 'EVENT' && submission.status !== 'REMOVED' ? (
        <div>
          <Button asChild size="sm" variant="outline">
            <Link href={editHref(submission)}>
              <Pencil aria-hidden="true" className="size-4" />
              {submission.status === 'REJECTED' ? 'Editar y reenviar' : 'Editar'}
            </Link>
          </Button>
        </div>
      ) : null}
    </li>
  );
}

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; submissions: Submission[] };

/** Mis envíos: what happened to each of the author's contributions. */
export function MySubmissions() {
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const reload = () => {
    setState({ status: 'loading' });
    setReloadKey((key) => key + 1);
  };

  useEffect(() => {
    let active = true;
    getMySubmissions()
      .then((submissions) => {
        if (active) setState({ status: 'ready', submissions });
      })
      .catch((loadError: unknown) => {
        if (active) setState({ status: 'error', message: getApiError(loadError) });
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const all = state.status === 'ready' ? state.submissions : [];
  const types = [
    { id: 'all', label: 'Todos', accepts: () => true },
    {
      id: 'materials',
      label: 'Materiales',
      accepts: (item: Submission) => item.type === 'MATERIAL',
    },
    {
      id: 'experiences',
      label: 'Experiencias',
      accepts: (item: Submission) =>
        item.type === 'COURSE_REVIEW' || item.type === 'EXAM_EXPERIENCE',
    },
    {
      id: 'classifieds',
      label: 'Clasificados',
      accepts: (item: Submission) => item.type === 'CLASSIFIED',
    },
    { id: 'events', label: 'Eventos', accepts: (item: Submission) => item.type === 'EVENT' },
  ];
  const typed = all.filter(types.find((type) => type.id === typeFilter)!.accepts);
  const filtered = typed.filter((item) => statusFilter === 'all' || item.status === statusFilter);
  const statuses = [
    ['all', 'Todos los estados'],
    ['PUBLISHED', 'Publicados'],
    ['PENDING_REVIEW', 'En revisión previa'],
    ['REJECTED', 'Rechazados'],
    ['HIDDEN', 'Ocultos'],
    ['REMOVED', 'Retirados'],
  ] as const;
  const experiences = all.filter(
    (item) => item.type === 'COURSE_REVIEW' || item.type === 'EXAM_EXPERIENCE',
  );

  return (
    <>
      <section className="grid gap-4 font-sans" id="mis-envios">
        <div>
          <h2 className="text-2xl font-extrabold tracking-[-0.03em]">Publicaciones</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Acá ves qué pasó con cada aporte. Publicado no significa aprobado ni garantiza su
            corrección.
          </p>
        </div>

        <MyCorrectionSuggestions />
        {state.status === 'ready' ? (
          <>
            <div aria-label="Tipo de aporte" className="flex flex-wrap gap-2">
              {types.map((type) => (
                <button
                  key={type.id}
                  type="button"
                  className={cn(
                    spaceControl,
                    typeFilter === type.id && 'bg-primary text-primary-foreground',
                  )}
                  aria-pressed={typeFilter === type.id}
                  onClick={() => setTypeFilter(type.id)}
                >
                  {type.label} <span>{all.filter(type.accepts).length}</span>
                </button>
              ))}
            </div>
            <div aria-label="Estado de publicación" className="flex flex-wrap gap-2">
              {statuses.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={cn(spaceControl, statusFilter === id && 'bg-secondary')}
                  aria-pressed={statusFilter === id}
                  onClick={() => setStatusFilter(id)}
                >
                  {label}{' '}
                  <span>{typed.filter((item) => id === 'all' || item.status === id).length}</span>
                </button>
              ))}
            </div>
          </>
        ) : null}

        {state.status === 'loading' ? <LoadingState heading="Cargando tus envíos" /> : null}
        {state.status === 'error' ? (
          <ErrorState
            action={
              <Button onClick={reload} size="sm">
                Reintentar
              </Button>
            }
            description={state.message}
            heading="No pudimos cargar tus envíos"
          />
        ) : null}
        {state.status === 'ready' && state.submissions.length === 0 ? (
          <EmptyState
            illustration="submissions"
            context="MIS ENVÍOS"
            action={
              <Button asChild>
                <Link href="/materiales/nuevo">Subir material</Link>
              </Button>
            }
            heading="Todavía no compartiste nada."
            description="Lo que subas aparece acá con su estado: publicado, en revisión previa u oculto mientras se revisa."
          />
        ) : null}
        {state.status === 'ready' && state.submissions.length > 0 ? (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0">
              {filtered.length === 0 ? (
                <p className="rounded-xl border-[1.5px] border-foreground bg-card p-6 text-sm">
                  No hay aportes con estos filtros.
                </p>
              ) : null}
              <ul className="grid gap-4">
                {filtered.map((submission) => (
                  <SubmissionItem
                    key={`${submission.type}-${submission.id}`}
                    onChanged={reload}
                    submission={submission}
                  />
                ))}
              </ul>
            </div>
            <aside className="grid min-w-0 gap-4">
              {(
                [
                  ['CLASSIFIED', 'Mis avisos de Clasificados'],
                  ['EVENT', 'Mis eventos'],
                ] as const
              ).map(([type, title]) => (
                <section
                  key={type}
                  className="rounded-2xl border-[1.5px] border-foreground bg-card p-5"
                >
                  <h3 className="text-lg font-extrabold">{title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {all.filter((item) => item.type === type).length} en total
                  </p>
                  <ul className="mt-3 grid gap-3">
                    {all
                      .filter((item) => item.type === type)
                      .slice(0, 3)
                      .map((item) => (
                        <li key={item.id} className="border-t border-line pt-3">
                          <p className="text-sm font-bold">{item.title}</p>
                          <p className="text-sm text-muted-foreground">
                            {STATUS[item.status].label}
                          </p>
                        </li>
                      ))}
                  </ul>
                </section>
              ))}
              <section className="rounded-2xl border-[1.5px] border-foreground bg-card p-5">
                <h3 className="text-lg font-extrabold">Mis experiencias</h3>
                <p className="mt-3 text-sm text-muted-foreground">
                  {experiences.filter((item) => !item.isAnonymous).length} con nombre ·{' '}
                  {experiences.filter((item) => item.isAnonymous).length} anónimas
                </p>
                <p className="mt-2 text-sm">
                  Las anónimas solo aparecen acá. Nadie más puede ver que son tuyas.
                </p>
                {/* eslint-disable-next-line @next/next/no-img-element -- owner-authorized local illustration */}
                <img
                  alt=""
                  src="/assets/ilustraciones/gato-trofeo.webp"
                  width={240}
                  height={216}
                  className="mx-auto mt-4 h-auto w-32"
                />
              </section>
            </aside>
          </div>
        ) : null}
      </section>
      <MySanctions />
    </>
  );
}
