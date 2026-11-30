'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { useToast } from '@/components/ui';
import { Button, EmptyState, ErrorState, LoadingState } from '@/components/ui/shadcn';
import { getApiError } from '@/lib/apiHelpers';
import {
  eventImageUrl,
  eventPublicationRefusal,
  fetchEventImage,
  getEditableEvent,
  updateEvent,
} from '@/lib/events-client';
import type { PriorReviewReason } from '@/lib/publication-outcome';
import { useAuthStore } from '@/stores/authStore';
import type { EditableEvent, EventInput } from '@/types/events';

import { DeleteEventDialog } from './DeleteEventDialog';
import {
  CenteredMessage,
  type EventRefusal,
  PendingReviewNotice,
  RefusalAlert,
  SessionLoading,
  SignInPrompt,
  useFacultyOptions,
} from './event-page-parts';
import { EventForm, type EventFormValues, type StoredFecha, toEventDateRow } from './EventForm';
import type { StoredEventImage } from './EventImagesField';

/**
 * The PATCH answers 409 `EVENT_NOT_EDITABLE` for these; the page says so first.
 * A rejected evento is edited: saving it resubmits it.
 */
const NOT_EDITABLE: Partial<Record<EditableEvent['status'], string>> = {
  REMOVED: 'Este evento fue retirado y no se puede editar.',
};

const IMAGE_FETCH_FAILED =
  'No pudimos recuperar las imágenes que ya tenía el evento. Probá de nuevo.';

type Editing = {
  event: EditableEvent;
  values: EventFormValues;
  images: StoredEventImage[];
  started: StoredFecha[];
};

type LoadState =
  | { status: 'forbidden' }
  | { status: 'not-found' }
  | { status: 'error'; message: string }
  | ({ status: 'ready' } & Editing);

/** The evento as the form holds it; the confirmation was given when it was published. */
function toEditing(event: EditableEvent, now: number): Editing {
  return {
    event,
    values: {
      title: event.title,
      description: event.description,
      category: event.category,
      facultyId: event.facultyId,
      audience: event.audience,
      modality: event.modality,
      place: event.place ?? '',
      onlineUrl: event.onlineUrl ?? '',
      registrationUrl: event.registrationUrl ?? '',
      capacity: event.capacity === null ? '' : String(event.capacity),
      cost: event.isFree ? 'FREE' : event.priceNote ? 'PAID' : '',
      priceNote: event.priceNote ?? '',
      dates: event.dates.map(toEventDateRow),
      confirmed: true,
    },
    images: event.images.map(({ path }) => ({ path, url: eventImageUrl(path) })),
    started: event.dates.filter(({ startsAt }) => new Date(startsAt).getTime() <= now),
  };
}

const statusOf = (error: unknown) =>
  (error as { response?: { status?: number } } | undefined)?.response?.status;

/** Whether `images` is the evento's own set of flyers, untouched and in order. */
const keepsImages = (images: (File | StoredEventImage)[], stored: StoredEventImage[]) =>
  images.length === stored.length && images.every((image, index) => image === stored[index]);

/**
 * «Editar evento» at `/eventos/[id]/editar` (openspec events/publishing
 * «Editing an evento» and «Deleting an evento»): only the author gets the
 * form, prefilled from `GET /events/:id/edit`. Started fechas may stay as
 * they were; a change to the flyers sends the whole new set.
 */
export function EditEventForm({ id }: { id: string }) {
  const router = useRouter();
  const { addToast } = useToast();
  const user = useAuthStore((state) => state.user);
  const isAuthLoading = useAuthStore((state) => state.isLoading);
  const faculties = useFacultyOptions();
  const [loaded, setLoaded] = useState<{ key: string; state: LoadState } | null>(null);
  const [refusal, setRefusal] = useState<EventRefusal | null>(null);
  const [pendingReason, setPendingReason] = useState<PriorReviewReason | 'RESUBMITTED' | null>(
    null,
  );
  const userId = user?.id;
  const loadKey = userId ? `${userId}:${id}` : null;
  const fichaHref = `/eventos/${encodeURIComponent(id)}`;

  useEffect(() => {
    if (!loadKey) return;
    let current = true;
    const settle = (state: LoadState) => {
      if (current) setLoaded({ key: loadKey, state });
    };
    getEditableEvent(id)
      .then((event) => settle({ status: 'ready', ...toEditing(event, Date.now()) }))
      .catch((error: unknown) => {
        const status = statusOf(error);
        if (status === 403) settle({ status: 'forbidden' });
        else if (status === 404 || status === 400) settle({ status: 'not-found' });
        else settle({ status: 'error', message: getApiError(error) });
      });
    return () => {
      current = false;
    };
  }, [id, loadKey]);

  if (isAuthLoading) return <SessionLoading />;

  if (!user) {
    return (
      <SignInPrompt
        description="Solo quien publicó el evento puede editarlo. Después de iniciar sesión volvés a este formulario."
        heading="Iniciá sesión para editar tu evento"
        returnPath={`${fichaHref}/editar`}
      />
    );
  }

  if (pendingReason) return <PendingReviewNotice reason={pendingReason} />;

  const state = loaded?.key === loadKey ? loaded.state : null;
  const onDeleted = () => {
    addToast('Eliminaste el evento.', 'success');
    router.push('/profile/me#mis-envios');
  };

  if (!state) {
    return (
      <CenteredMessage>
        <LoadingState heading="Cargando el evento" />
      </CenteredMessage>
    );
  }

  if (state.status === 'forbidden') {
    return (
      <CenteredMessage>
        <section className="grid max-w-lg gap-5 border border-border bg-card p-7 text-center">
          <h1 className="font-sans text-3xl font-bold text-foreground">
            Solo quien publicó el evento puede editarlo
          </h1>
          <p className="font-sans leading-relaxed text-muted-foreground">
            Si es tuyo, entrá con la cuenta con la que lo publicaste.
          </p>
          <Button asChild className="justify-self-center" variant="outline">
            <Link href={fichaHref}>Ver el evento</Link>
          </Button>
        </section>
      </CenteredMessage>
    );
  }

  if (state.status === 'not-found' || state.status === 'error') {
    return (
      <div className="mx-auto w-full max-w-[1180px] px-3 py-16 sm:px-6">
        {state.status === 'not-found' ? (
          <EmptyState
            action={
              <Button asChild variant="outline">
                <Link href="/eventos">Volver a eventos</Link>
              </Button>
            }
            description="Ese evento no existe o fue eliminado."
            heading="Evento no encontrado"
          />
        ) : (
          <ErrorState description={state.message} heading="No pudimos cargar el evento" />
        )}
      </div>
    );
  }

  const notEditable = NOT_EDITABLE[state.event.status];
  if (notEditable) {
    return (
      <CenteredMessage>
        <section className="grid max-w-lg gap-5 border border-border bg-card p-7 text-center">
          <h1 className="font-sans text-3xl font-bold text-foreground">{state.event.title}</h1>
          <p className="font-sans leading-relaxed text-muted-foreground">{notEditable}</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button asChild variant="outline">
              <Link href="/profile/me#mis-envios">Ver mis envíos</Link>
            </Button>
            <DeleteEventDialog id={id} onDeleted={onDeleted} />
          </div>
        </section>
      </CenteredMessage>
    );
  }

  const save = async (input: EventInput, images: (File | StoredEventImage)[]) => {
    setRefusal(null);
    let files: File[] | undefined;
    if (!keepsImages(images, state.images)) {
      try {
        files = await Promise.all(
          images.map((image) => (image instanceof File ? image : fetchEventImage(image.path))),
        );
      } catch {
        setRefusal({ message: IMAGE_FETCH_FAILED });
        return;
      }
    }
    try {
      const result = await updateEvent(id, input, files);
      if (result.outcome === 'PENDING_REVIEW') {
        setPendingReason(result.reason);
        return;
      }
      router.push(fichaHref);
    } catch (error) {
      setRefusal(eventPublicationRefusal(error) ?? { message: getApiError(error) });
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1180px] px-3 py-8 sm:px-6 sm:py-10">
      <Link
        className="inline-flex min-h-11 items-center gap-2 font-sans text-sm font-bold text-primary underline decoration-primary/35 underline-offset-4"
        href={fichaHref}
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Volver al evento
      </Link>

      <header className="mt-5 mb-7">
        <p className="font-mono text-[0.68rem] font-extrabold tracking-[0.14em] text-primary uppercase">
          Editar evento
        </p>
        <h1 className="mt-3 font-sans text-5xl leading-[0.92] font-extrabold tracking-[-0.055em] text-foreground sm:text-6xl">
          Editá tu <span className="text-primary">evento</span>
          <span className="text-[#FA6304]">.</span>
        </h1>
      </header>

      <EventForm
        alert={<RefusalAlert refusal={refusal} />}
        author={{ name: user.displayName || user.username, username: user.username }}
        cancelHref={fichaHref}
        faculties={faculties}
        formLabel="Editar evento"
        initialImages={state.images}
        initialValues={state.values}
        onSubmit={save}
        pendingLabel="Guardando…"
        startedDates={state.started}
        storedDates={state.event.dates}
        submitLabel="Guardar cambios"
      />

      <section
        aria-label="Eliminar evento"
        className="mt-10 grid gap-3 rounded-xl border-[1.5px] border-destructive/40 bg-card p-5 font-sans"
      >
        <p className="text-sm font-semibold text-secondary-foreground">
          Si ya no va a pasar, podés eliminarlo. Deja de aparecer en el listado, en el calendario y
          en la búsqueda.
        </p>
        <div>
          <DeleteEventDialog id={id} onDeleted={onDeleted} />
        </div>
      </section>
    </div>
  );
}
