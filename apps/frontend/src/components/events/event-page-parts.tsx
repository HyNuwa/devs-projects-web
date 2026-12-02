'use client';

import { Clock } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/shadcn';
import { loginHrefForReturnPath } from '@/lib/auth-return-path';
import { eventReviewReasonText } from '@/lib/events-client';
import { getInstitutions } from '@/lib/study-plans-client';
import type { EventReviewReason } from '@/types/events';

import type { FacultyOption } from './EventForm';

/** A refusal from the server: its message, and the evento it points to, if any. */
export type EventRefusal = { message: string; existingId?: string };

/**
 * Every facultad, labelled with its university, for the Facultad select.
 * `retryFaculties` is set only when they could not be loaded, and loads them again.
 */
export function useFacultyOptions() {
  const [loaded, setLoaded] = useState<{
    faculties: FacultyOption[];
    status: 'loading' | 'failed' | 'ready';
  }>({
    faculties: [],
    status: 'loading',
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    void getInstitutions()
      .then((tree) => {
        if (!current) return;
        setLoaded({
          faculties: tree.flatMap((university) =>
            university.faculties.map((faculty) => ({
              id: faculty.id,
              label: `${faculty.name} · ${university.shortName}`,
            })),
          ),
          status: 'ready',
        });
      })
      .catch(() => {
        if (current) setLoaded({ faculties: [], status: 'failed' });
      });
    return () => {
      current = false;
    };
  }, [attempt]);

  const retry = () => {
    setLoaded({ faculties: [], status: 'loading' });
    setAttempt((count) => count + 1);
  };

  return {
    faculties: loaded.faculties,
    facultyStatus: loaded.status,
    retryFaculties: loaded.status === 'failed' ? retry : undefined,
  };
}

export function CenteredMessage({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto grid min-h-[60vh] max-w-[44rem] place-items-center px-5 py-16">
      {children}
    </div>
  );
}

export function SessionLoading() {
  return (
    <CenteredMessage>
      <p aria-live="polite" className="font-sans text-sm text-muted-foreground">
        Cargando tu sesión…
      </p>
    </CenteredMessage>
  );
}

export function SignInPrompt({
  description,
  heading,
  returnPath,
}: {
  description: string;
  heading: string;
  returnPath: string;
}) {
  return (
    <CenteredMessage>
      <section className="grid max-w-lg gap-5 border border-border bg-card p-7 text-center">
        <h1 className="font-sans text-3xl font-bold text-foreground">{heading}</h1>
        <p className="font-sans leading-relaxed text-muted-foreground">{description}</p>
        <Button asChild className="justify-self-center">
          <Link href={loginHrefForReturnPath(returnPath)}>Iniciar sesión</Link>
        </Button>
      </section>
    </CenteredMessage>
  );
}

/**
 * The confirmation of an evento that waits for revisión previa, with its reason;
 * `RESUBMITTED` is a rejected evento its author corrected and sent again.
 */
export function PendingReviewNotice({ reason }: { reason: EventReviewReason }) {
  return (
    <section className="mx-auto grid max-w-2xl gap-4 px-5 py-14 text-center font-sans">
      <Clock aria-hidden="true" className="mx-auto size-10 text-primary" />
      <h1 className="text-4xl font-extrabold tracking-[-0.04em]">En revisión previa</h1>
      <p className="text-muted-foreground">{eventReviewReasonText(reason)}</p>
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

/** A refusal shown above the publish bar; a duplicate links to the evento already published. */
export function RefusalAlert({ refusal }: { refusal: EventRefusal | null }) {
  if (!refusal) return null;
  return (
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
  );
}
