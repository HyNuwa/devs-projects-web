'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { Breadcrumb, Button, PageTitle } from '@/components/ui/shadcn';
import { createEvent, eventPublicationRefusal, eventRefusalMessage } from '@/lib/events-client';
import { organizers } from '@/lib/organizers-client';
import type { PriorReviewReason } from '@/lib/publication-outcome';
import { useFacultyOptions } from '@/lib/use-faculty-options';
import { useAuthStore } from '@/stores/authStore';
import type { EventBacking, EventInput } from '@/types/events';

import {
  clearEventDraft,
  type EventDraftValues,
  readEventDraft,
  saveEventDraft,
} from './event-draft';
import {
  type EventRefusal,
  PendingReviewNotice,
  RefusalAlert,
  SessionLoading,
  SignInPrompt,
} from './event-page-parts';
import { EventForm, type EventFormValues } from './EventForm';
import type { StoredEventImage } from './EventImagesField';

const RETURN_PATH = '/eventos/nuevo';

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
  const { faculties, retryFaculties } = useFacultyOptions();
  const [refusal, setRefusal] = useState<EventRefusal | null>(null);
  const [pendingReason, setPendingReason] = useState<PriorReviewReason | null>(null);
  const [draftOffer, setDraftOffer] = useState<DraftOffer | null>(null);
  const [restoredValues, setRestoredValues] = useState<EventFormValues>();
  const [eligible, setEligible] = useState<{ ownerId: string; items: EventBacking[] }>();
  const [selected, setSelected] = useState<{ ownerId: string; id: string }>();
  const userId = user?.id;
  const eligibleOrganizers = eligible?.ownerId === userId ? eligible?.items : undefined;
  const selectedOrganizerId = selected?.ownerId === userId ? selected?.id : undefined;
  const organizationId = eligibleOrganizers?.some(({ id }) => id === selectedOrganizerId)
    ? selectedOrganizerId
    : undefined;
  useEffect(() => {
    if (!userId || isAuthLoading) return;
    let active = true;
    void organizers
      .eligible()
      .then((items) => {
        if (active) setEligible({ ownerId: userId, items });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [userId, isAuthLoading]);

  // Read the signed-in account's draft once, when it is known.
  if (user && draftOffer?.ownerId !== user.id) {
    setDraftOffer({ ownerId: user.id, values: readEventDraft(user.id) });
  }

  const publish = async (input: EventInput, images: (File | StoredEventImage)[]) => {
    setRefusal(null);
    try {
      const result = await createEvent(
        organizationId ? { ...input, organizationId } : input,
        images.filter((image): image is File => image instanceof File),
      );
      clearEventDraft();
      if (result.outcome === 'PENDING_REVIEW') {
        setPendingReason(result.reason);
        return;
      }
      router.push(`/eventos/${encodeURIComponent(result.event.id)}`);
    } catch (error) {
      setRefusal(eventPublicationRefusal(error) ?? { message: eventRefusalMessage(error) });
    }
  };

  if (isAuthLoading) return <SessionLoading />;

  if (!user) {
    return (
      <SignInPrompt
        description="Los eventos se publican con tu cuenta. Después de iniciar sesión volvés a este formulario."
        heading="Iniciá sesión para publicar un evento"
        returnPath={RETURN_PATH}
      />
    );
  }

  if (pendingReason) return <PendingReviewNotice reason={pendingReason} />;

  const ownerId = user.id;
  const offeredDraft = draftOffer?.ownerId === ownerId ? draftOffer.values : null;
  const closeOffer = () => setDraftOffer({ ownerId, values: null });
  const saveDraft = (values: EventFormValues) => {
    closeOffer();
    return saveEventDraft(ownerId, {
      ...values,
      organizationId: eligibleOrganizers ? organizationId : selectedOrganizerId,
    });
  };

  return (
    <div className="page-container py-8 sm:py-10">
      <Breadcrumb items={[{ href: '/eventos', label: 'Eventos' }, { label: 'Crear evento' }]} />

      <header className="mt-5 mb-7">
        <p className="font-sans text-sm font-extrabold tracking-[0.14em] text-primary uppercase">
          Nuevo evento
        </p>
        <PageTitle
          accent="evento"
          className="mt-3 text-5xl leading-[0.92] tracking-[-0.055em] sm:text-6xl"
          lead="Publicá un"
        />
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
            const { organizationId, ...values } = offeredDraft;
            setRestoredValues({
              ...values,
              audience: values.audience === 'UNIVERSITY' ? '' : values.audience,
              confirmed: false,
            });
            setSelected(organizationId ? { ownerId, id: organizationId } : undefined);
            closeOffer();
          }}
        />
      ) : null}

      <EventForm
        alert={<RefusalAlert refusal={refusal} />}
        author={{ name: user.displayName || user.username, username: user.username }}
        cancelHref="/eventos"
        faculties={faculties}
        onRetryFaculties={retryFaculties}
        onSaveDraft={saveDraft}
        onSubmit={publish}
        organizerPicker={
          <div className="mb-3 grid gap-2 font-sans">
            {eligibleOrganizers && eligibleOrganizers.length > 0 ? (
              <label className="grid gap-1 text-sm font-bold">
                Publicar en nombre de
                <select
                  className="min-h-11 rounded-xl border-[1.5px] border-foreground bg-card p-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
                  value={organizationId ?? ''}
                  onChange={(event) => {
                    const id = event.target.value;
                    setSelected(id ? { ownerId, id } : undefined);
                  }}
                >
                  <option value="">A mi nombre</option>
                  {eligibleOrganizers.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name} · verificado
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <Link
              className="inline-flex min-h-11 items-center text-sm font-bold text-link underline outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
              href="/eventos/organizadores"
            >
              Verificar o gestionar una agrupación
            </Link>
          </div>
        }
        restoredValues={restoredValues}
        submitLabel="Publicar evento"
      />
    </div>
  );
}
