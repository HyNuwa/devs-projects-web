'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { LockKeyhole } from 'lucide-react';

import { AuthGuard } from '@/components/auth/AuthGuard';
import { EmptyState, LoadingState, PageTitle } from '@/components/ui/shadcn';
import { MaterialCard } from '@/components/subjects/subject-hub-parts';
import { getSavedMaterials } from '@/lib/mochila-client';
import { getMyProgress } from '@/lib/progress-client';
import { getMySubmissions, type PublicationStatus } from '@/lib/submissions-client';
import { jujuyEntryLabel, listEvents } from '@/lib/events-client';
import { useAuthStore } from '@/stores/authStore';
import { SpaceTabs, spaceControl } from './SpaceTabs';
import styles from './MochilaPage.module.css';

type Remote<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T };

function usePrivateRead<T>(read: () => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<Remote<T>>({ status: 'loading' });
  useEffect(() => {
    let active = true;
    void read().then(
      (data) => {
        if (active) setState({ status: 'ready', data });
      },
      () => {
        if (active) setState({ status: 'error' });
      },
    );
    return () => {
      active = false;
    };
  }, [read, attempt]);
  return {
    state,
    retry: () => {
      setState({ status: 'loading' });
      setAttempt((value) => value + 1);
    },
  };
}

const readSaved = () => getSavedMaterials();
const readEvents = () => listEvents(new URLSearchParams({ interested: 'true' }));
const statusLabels: Record<PublicationStatus, string> = {
  PUBLISHED: 'Publicado',
  PENDING_REVIEW: 'En revisión previa',
  REJECTED: 'Rechazado',
  HIDDEN: 'Oculto mientras se revisa',
  REMOVED: 'Retirado',
};

function ReadState<T>({
  read,
  name,
  children,
}: {
  read: ReturnType<typeof usePrivateRead<T>>;
  name: string;
  children: (data: T) => ReactNode;
}) {
  if (read.state.status === 'loading') return <LoadingState heading={`Cargando ${name}`} />;
  if (read.state.status === 'error')
    return (
      <div
        className="grid gap-3 rounded-xl border-[1.5px] border-foreground bg-card p-4"
        role="alert"
      >
        <p>No pudimos cargar {name}.</p>
        <button
          className={spaceControl}
          onClick={read.retry}
          type="button"
          aria-label={`Reintentar ${name}`}
        >
          Reintentar
        </button>
      </div>
    );
  return children(read.state.data);
}

function SavedMaterials() {
  const [page, setPage] = useState(1);
  const read = usePrivateRead(readSaved);
  const [later, setLater] = useState<Remote<Awaited<ReturnType<typeof getSavedMaterials>>> | null>(
    null,
  );
  const current = later ?? read.state;
  const loadPage = async (next: number) => {
    setLater({ status: 'loading' });
    try {
      const data = await getSavedMaterials(next);
      setPage(next);
      setLater({ status: 'ready', data });
    } catch {
      setLater({ status: 'error' });
    }
  };
  return (
    <section aria-labelledby="saved-title">
      <h2 id="saved-title" className={styles.sectionTitle}>
        Guardados
      </h2>
      <ReadState
        name="Guardados"
        read={{
          state: current,
          retry: () => {
            if (later) void loadPage(page);
            else read.retry();
          },
        }}
      >
        {(data) =>
          data.meta.total === 0 ? (
            <EmptyState
              heading="Todavía no guardaste materiales"
              description="0 materiales guardados. Guardá los recursos que quieras tener a mano mientras estudiás."
            />
          ) : (
            <>
              <p className="mb-4 text-sm text-muted-foreground">
                {data.meta.total} materiales guardados
              </p>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {data.data.map((material) => (
                  <MaterialCard key={material.id} material={material} showSubject />
                ))}
              </div>
              {data.meta.totalPages > 1 ? (
                <nav
                  aria-label="Páginas de Guardados"
                  className="mt-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <button
                    className={spaceControl}
                    disabled={page <= 1}
                    onClick={() => void loadPage(page - 1)}
                    type="button"
                  >
                    Anterior
                  </button>
                  <span className="text-sm">
                    Página {page} de {data.meta.totalPages}
                  </span>
                  <button
                    className={spaceControl}
                    disabled={page >= data.meta.totalPages}
                    onClick={() => void loadPage(page + 1)}
                    type="button"
                  >
                    Siguiente
                  </button>
                </nav>
              ) : null}
            </>
          )
        }
      </ReadState>
    </section>
  );
}

function Dashboard({ name }: { name: string }) {
  const progress = usePrivateRead(getMyProgress);
  const submissions = usePrivateRead(getMySubmissions);
  const events = usePrivateRead(readEvents);
  return (
    <article className={styles.page}>
      <SpaceTabs active="mochila" className={styles.tabs} />
      <header className={styles.hero}>
        <div className={styles.greeting}>
          <p className="mb-4 flex items-center gap-2 text-sm font-bold text-muted-foreground">
            <LockKeyhole aria-hidden="true" className="size-4 shrink-0" />
            Tu mochila es privada: solo la ves vos
          </p>
          <PageTitle lead="Buenas," accent={name} className={styles.title} />
          <p className="mt-4 text-base text-muted-foreground">
            Todo lo que necesitás para estudiar, a mano.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            {progress.state.status === 'ready' ? (
              <span className={styles.level}>
                Nv. {progress.state.data.level} · {progress.state.data.levelName}
              </span>
            ) : null}
            {submissions.state.status === 'ready' ? (
              <span className={styles.stat}>
                {submissions.state.data.length} aportes ·{' '}
                {submissions.state.data.filter((item) => item.status === 'PENDING_REVIEW').length}{' '}
                en revisión previa
              </span>
            ) : null}
          </div>
          {progress.state.status === 'error' ? (
            <button className={`${spaceControl} mt-4`} onClick={progress.retry} type="button">
              Reintentar nivel
            </button>
          ) : null}
        </div>
        <Image
          alt=""
          src="/assets/ilustraciones/hero-mochila-abierta.webp"
          width={900}
          height={485}
          sizes="(max-width: 640px) 280px, 550px"
          className={styles.illustration}
          priority
        />
      </header>
      <div className={styles.columns}>
        <div className="min-w-0">
          <SavedMaterials />
        </div>
        <aside className="grid min-w-0 content-start gap-6">
          <section aria-labelledby="events-title" className={styles.panel}>
            <h2 id="events-title" className={styles.sectionTitle}>
              Próximos eventos
            </h2>
            <p className="mb-4 text-sm text-muted-foreground">
              Los que marcaste con «Me interesa».
            </p>
            <ReadState name="Próximos eventos" read={events}>
              {(data) =>
                data.items.length ? (
                  <ul className={styles.rows}>
                    {data.items.slice(0, 3).map((event) => (
                      <li key={event.dateId}>
                        <Link
                          className={styles.rowLink}
                          href={`/eventos/${encodeURIComponent(event.eventId)}?date=${encodeURIComponent(event.dateId)}`}
                        >
                          <span className="block text-sm font-bold text-link">
                            {jujuyEntryLabel(event.startsAt)}
                          </span>
                          {event.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState
                    heading="Todavía no marcaste eventos"
                    description="Elegí «Me interesa» en los eventos a los que quieras volver."
                    action={
                      <Link className={spaceControl} href="/eventos">
                        Explorar eventos
                      </Link>
                    }
                  />
                )
              }
            </ReadState>
          </section>
          <section aria-labelledby="submissions-title" className={styles.panel}>
            <h2 id="submissions-title" className={styles.sectionTitle}>
              Mis envíos
            </h2>
            <p className="mb-4 text-sm text-muted-foreground">
              Publicar no garantiza la corrección del contenido.
            </p>
            <ReadState name="Mis envíos" read={submissions}>
              {(data) =>
                data.length ? (
                  <ul className={styles.rows}>
                    {[...data]
                      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                      .slice(0, 3)
                      .map((item) => (
                        <li key={`${item.type}:${item.id}`} className="grid gap-2 py-4">
                          <span className="font-bold text-pretty break-words">{item.title}</span>
                          <span className={styles.status}>{statusLabels[item.status]}</span>
                        </li>
                      ))}
                  </ul>
                ) : (
                  <EmptyState
                    heading="Todavía no hiciste envíos"
                    description="Tus aportes y sus estados van a aparecer acá."
                    action={
                      <Link className={spaceControl} href="/materiales/nuevo">
                        Subir material
                      </Link>
                    }
                  />
                )
              }
            </ReadState>
            <Link className={`${spaceControl} mt-4 w-full`} href="/mi-espacio/aportes">
              Ver Mis aportes
            </Link>
          </section>
        </aside>
      </div>
    </article>
  );
}

export function MochilaPage() {
  const user = useAuthStore((state) => state.user);
  return (
    <AuthGuard>
      {user ? <Dashboard key={user.id} name={user.displayName || user.username} /> : null}
    </AuthGuard>
  );
}
