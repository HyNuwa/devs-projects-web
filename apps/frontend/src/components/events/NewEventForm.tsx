'use client';

import { ArrowLeft, Clock } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/shadcn';
import { getApiError } from '@/lib/apiHelpers';
import { loginHrefForReturnPath } from '@/lib/auth-return-path';
import { createEvent, eventPublicationRefusal } from '@/lib/events-client';
import { type PriorReviewReason, priorReviewReasonText } from '@/lib/publication-outcome';
import { getInstitutions } from '@/lib/study-plans-client';
import { useAuthStore } from '@/stores/authStore';
import type { EventInput } from '@/types/events';

import {
  clearEventDraft,
  type EventDraftValues,
  readEventDraft,
  saveEventDraft,
} from './event-draft';
import { EventForm, type EventFormValues, type FacultyOption } from './EventForm';

const RETURN_PATH = '/eventos/nuevo';

type Refusal = { message: string; existingId?: string };

/** The saved draft offered to `ownerId`, until restored or discarded. */
type DraftOffer = { ownerId: string; values: EventDraftValues | null };

function DraftNotice({ onDiscard, onRestore }: { onDiscard: () => void; onRestore: () => void }) {
  return (
    <section
      aria-label="Borrador"
      className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border-[1.5px] border-primary bg-secondary px-4 py-3"
    >
      <div className="grid min-w-0 gap-0.5 font-sans">
        <p className="text-sm font-extrabold text-secondary-foreground">
          Tenés un borrador guardado
        </p>
        <p className="text-xs font-semibold text-muted-foreground">
          Las imágenes no se guardan en el borrador.
        </p>
      </div>
      <div className="ml-auto flex gap-2">
        <Button onClick={onRestore} type="button">
          Restaurar
        </Button>
        <Button onClick={onDiscard} type="button" variant="outline">
          Descartar
        </Button>
      </div>
    </section>
  );
}

function CenteredMessage({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto grid min-h-[60vh] max-w-[44rem] place-items-center px-5 py-16">
      {children}
    </div>
  );
}

/** The confirmation of an evento that waits for revisión previa, with its reason. */
function PendingReviewNotice({ reason }: { reason: PriorReviewReason }) {
  return (
    <section className="mx-auto grid max-w-2xl gap-4 px-5 py-14 text-center font-sans">
      <Clock aria-hidden="true" className="mx-auto size-10 text-primary" />
      <h1 className="text-4xl font-extrabold tracking-[-0.04em]">En revisión previa</h1>
      <p className="text-muted-foreground">{priorReviewReasonText[reason]}</p>
      <p className="font-semibold text-secondary-foreground">
        Tu evento se va a ver cuando moderación lo revise.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link href="/profile/me#mis-envios">Ver mis envíos</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/eventos">Volver a eventos</Link>
        </Button>
      </div>
    </section>
  );
}

/**
 * «Crear evento» at `/eventos/nuevo` (openspec events/publishing «Publishing an
 * evento»): a signed-out visitor is sent to sign in and back; a published
 * evento opens its ficha; revisión previa and the automatic checks are told
 * in place. The local draft («Local draft») is offered once when the page
 * opens, never restored silently, and cleared once the evento is accepted.
 */
export function NewEventForm() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const isAuthLoading = useAuthStore((state) => state.isLoading);
  const [faculties, setFaculties] = useState<FacultyOption[]>([]);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [pendingReason, setPendingReason] = useState<PriorReviewReason | null>(null);
  const [draftOffer, setDraftOffer] = useState<DraftOffer | null>(null);
  const [restoredValues, setRestoredValues] = useState<EventFormValues>();

  // Read the signed-in account's draft once, when it is known.
  if (user && draftOffer?.ownerId !== user.id) {
    setDraftOffer({ ownerId: user.id, values: readEventDraft(user.id) });
  }

  useEffect(() => {
    let current = true;
    void getInstitutions()
      .then((tree) => {
        if (!current) return;
        setFaculties(
          tree.flatMap((university) =>
            university.faculties.map((faculty) => ({
              id: faculty.id,
              label: `${faculty.name} · ${university.shortName}`,
            })),
          ),
        );
      })
      .catch(() => {
        if (current) setFaculties([]);
      });
    return () => {
      current = false;
    };
  }, []);

  const publish = async (input: EventInput, images: File[]) => {
    setRefusal(null);
    try {
      const result = await createEvent(input, images);
      clearEventDraft();
      if (result.outcome === 'PENDING_REVIEW') {
        setPendingReason(result.reason);
        return;
      }
      router.push(`/eventos/${encodeURIComponent(result.event.id)}`);
    } catch (error) {
      setRefusal(eventPublicationRefusal(error) ?? { message: getApiError(error) });
    }
  };

  if (isAuthLoading) {
    return (
      <CenteredMessage>
        <p aria-live="polite" className="font-sans text-sm text-muted-foreground">
          Cargando tu sesión…
        </p>
      </CenteredMessage>
    );
  }

  if (!user) {
    return (
      <CenteredMessage>
        <section className="grid max-w-lg gap-5 border border-border bg-card p-7 text-center">
          <h1 className="font-sans text-3xl font-bold text-foreground">
            Iniciá sesión para publicar un evento
          </h1>
          <p className="font-sans leading-relaxed text-muted-foreground">
            Los eventos se publican con tu cuenta. Después de iniciar sesión volvés a este
            formulario.
          </p>
          <Button asChild className="justify-self-center">
            <Link href={loginHrefForReturnPath(RETURN_PATH)}>Iniciar sesión</Link>
          </Button>
        </section>
      </CenteredMessage>
    );
  }

  if (pendingReason) return <PendingReviewNotice reason={pendingReason} />;

  const ownerId = user.id;
  const offeredDraft = draftOffer?.ownerId === ownerId ? draftOffer.values : null;
  const closeOffer = () => setDraftOffer({ ownerId, values: null });
  const saveDraft = (values: EventFormValues) => {
    closeOffer();
    return saveEventDraft(ownerId, values);
  };

  return (
    <div className="mx-auto w-full max-w-[1180px] px-3 py-8 sm:px-6 sm:py-10">
      <Link
        className="inline-flex min-h-11 items-center gap-2 font-sans text-sm font-bold text-primary underline decoration-primary/35 underline-offset-4"
        href="/eventos"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Volver a eventos
      </Link>

      <header className="mt-5 mb-7">
        <p className="font-mono text-[0.68rem] font-extrabold tracking-[0.14em] text-primary uppercase">
          Nuevo evento
        </p>
        <h1 className="mt-3 font-sans text-5xl leading-[0.92] font-extrabold tracking-[-0.055em] text-foreground sm:text-6xl">
          Publicá un <span className="text-primary">evento</span>
          <span className="text-[#FA6304]">.</span>
        </h1>
        <p className="mt-4 max-w-[60ch] font-sans text-base leading-relaxed font-medium text-secondary-foreground">
          Charlas, talleres, torneos o repasos: si pasa en el ambiente universitario, va acá.
          Publicar es gratis.
        </p>
      </header>

      {offeredDraft ? (
        <DraftNotice
          onDiscard={() => {
            clearEventDraft();
            closeOffer();
          }}
          onRestore={() => {
            setRestoredValues({ ...offeredDraft, confirmed: false });
            closeOffer();
          }}
        />
      ) : null}

      <EventForm
        alert={
          refusal ? (
            <p
              aria-live="assertive"
              className="rounded-xl border border-destructive bg-destructive/10 p-4 font-sans text-sm font-bold text-destructive-ink"
              role="alert"
            >
              {refusal.message}
              {refusal.existingId ? (
                <>
                  {' '}
                  <Link
                    className="text-link underline underline-offset-4"
                    href={`/eventos/${encodeURIComponent(refusal.existingId)}`}
                  >
                    Ver el evento que ya publicaste
                  </Link>
                </>
              ) : null}
            </p>
          ) : null
        }
        author={{ name: user.displayName || user.username, username: user.username }}
        cancelHref="/eventos"
        faculties={faculties}
        onSaveDraft={saveDraft}
        onSubmit={publish}
        restoredValues={restoredValues}
        submitLabel="Publicar evento"
      />
    </div>
  );
}
