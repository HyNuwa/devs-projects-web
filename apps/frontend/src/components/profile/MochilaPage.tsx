'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { LockKeyhole } from 'lucide-react';

import { AuthGuard } from '@/components/auth/AuthGuard';
import { EmptyState, PageTitle } from '@/components/ui/shadcn';
import { ReadState, usePrivateRead } from './private-space-read';
import { FollowedSubjects } from './FollowedSubjects';
import { SavedNoticeList, SavedTypesTabs, type SavedKind } from './SavedNoticeList';
import { MochilaNews } from './MochilaNews';
import { Collections } from './Collections';
import { UnsaveCollectionConfirmation } from './PrivateStudyDialog';
import { unsaveCollectionCount } from '@/lib/collection-unsave';
import { PRIVATE_MATERIALS_CHANGED } from '@/lib/private-materials-events';
import { ContinueStudying } from './ContinueStudying';
import { SavedMaterialRow } from './SavedMaterialRow';
import { getSavedMaterials } from '@/lib/mochila-client';
import { setMaterialSaved } from '@/lib/material-viewer-client';
import { getMyProgress } from '@/lib/progress-client';
import { getMySubmissions, type PublicationStatus } from '@/lib/submissions-client';
import { jujuyEntryLabel, listEvents } from '@/lib/events-client';
import { useAuthStore } from '@/stores/authStore';
import { SpaceTabs, spaceControl } from './SpaceTabs';
import styles from './MochilaPage.module.css';

const readEvents = () => listEvents(new URLSearchParams({ interested: 'true' }));
const statusLabels: Record<PublicationStatus, string> = {
  PUBLISHED: 'Publicado',
  PENDING_REVIEW: 'En revisión previa',
  REJECTED: 'Rechazado',
  HIDDEN: 'Oculto mientras se revisa',
  REMOVED: 'Retirado',
};

function SavedMaterials() {
  const [selected, setSelected] = useState<SavedKind>('resources');
  const [viewedAt] = useState(Date.now);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);
  const [removing, setRemoving] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState(false);
  const [warning, setWarning] = useState<{ id: string; count: number } | null>(null);
  const readSaved = useCallback(async () => {
    const data = await getSavedMaterials(page, pageSize);
    const target = Math.max(1, Math.min(page, data.meta.totalPages));
    return target === page ? data : getSavedMaterials(target, pageSize);
  }, [page, pageSize]);
  const read = usePrivateRead(readSaved, PRIVATE_MATERIALS_CHANGED);
  const current = read.state;
  const pendingFocus = useRef(false);
  useEffect(() => {
    if (!pendingFocus.current || current.status === 'loading') return;
    const target =
      current.status === 'error'
        ? document.querySelector<HTMLButtonElement>('button[aria-label="Reintentar Guardados"]')
        : document.getElementById('saved-title');
    target?.focus();
    pendingFocus.current = false;
  }, [current]);
  const loadPage = (next: number, limit = pageSize) => {
    setPage(next);
    setPageSize(limit);
    read.retry();
  };
  const remove = async (id: string, confirmation?: number) => {
    setRemoving(id);
    setRemoveError(false);
    try {
      if (confirmation === undefined) await setMaterialSaved(id, false);
      else await setMaterialSaved(id, false, confirmation);
      pendingFocus.current = true;
      setWarning(null);
      read.refresh();
    } catch (error) {
      const count = unsaveCollectionCount(error);
      if (count !== null) setWarning({ id, count });
      else setRemoveError(true);
    } finally {
      setRemoving(null);
    }
  };
  return (
    <section aria-labelledby="saved-title" className={styles.savedPanel}>
      <div className={styles.savedHeader}>
        <h2
          id="saved-title"
          tabIndex={-1}
          className={`${styles.sectionTitle} rounded outline-none focus-visible:ring-[3px] focus-visible:ring-ring`}
        >
          Guardados
        </h2>
        <SavedTypesTabs
          selected={selected}
          onChange={setSelected}
          total={current.status === 'ready' ? current.data.meta.total : undefined}
        />
        {selected === 'resources' && current.status === 'ready' ? (
          <>
            {current.data.meta.total > 0 ? (
              <button
                className={styles.viewAll}
                disabled={pageSize === 30}
                onClick={() => void loadPage(1, 30)}
                type="button"
              >
                {pageSize === 30 ? 'Vista completa' : `Ver los ${current.data.meta.total}`}
              </button>
            ) : null}
          </>
        ) : null}
      </div>
      {selected === 'resources' && removeError ? (
        <p className="mb-4 text-sm text-destructive-ink" role="alert">
          No pudimos quitar el material. Sigue en Guardados; probá de nuevo.
        </p>
      ) : null}
      {selected === 'resources' ? (
        <ReadState name="Guardados" read={read}>
          {(data) =>
            data.meta.total === 0 ? (
              <div id="saved-resources" role="tabpanel" aria-labelledby="saved-resources-tab">
                <EmptyState
                  heading="Todavía no guardaste materiales"
                  description="0 materiales guardados. Guardá los recursos que quieras tener a mano mientras estudiás."
                />
              </div>
            ) : (
              <>
                <p className="sr-only">{data.meta.total} materiales guardados</p>
                <div id="saved-resources" role="tabpanel" aria-labelledby="saved-resources-tab">
                  <ul aria-label="Materiales guardados">
                    {data.data.map((material) => (
                      <SavedMaterialRow
                        key={material.id}
                        material={material}
                        viewedAt={viewedAt}
                        busy={removing !== null}
                        onRemove={() => void remove(material.id)}
                      />
                    ))}
                  </ul>
                </div>
                {data.meta.totalPages > 1 ? (
                  <nav
                    aria-label="Páginas de Guardados"
                    className="mt-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <button
                      className={spaceControl}
                      disabled={data.meta.page <= 1}
                      onClick={() => void loadPage(data.meta.page - 1)}
                      type="button"
                    >
                      Anterior
                    </button>
                    <span className="text-sm">
                      Página {data.meta.page} de {data.meta.totalPages}
                    </span>
                    <button
                      className={spaceControl}
                      disabled={data.meta.page >= data.meta.totalPages}
                      onClick={() => void loadPage(data.meta.page + 1)}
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
      ) : (
        <SavedNoticeList key={selected} kind={selected} />
      )}
      <UnsaveCollectionConfirmation
        count={warning?.count ?? null}
        busy={removing !== null}
        error={removeError}
        onCancel={() => {
          setWarning(null);
          setRemoveError(false);
        }}
        onConfirm={() => {
          if (warning) void remove(warning.id, warning.count);
        }}
        focusTargetId={warning ? `saved-bookmark-${warning.id}` : undefined}
        fallbackFocusId="saved-title"
      />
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
          <p className={styles.eyebrow}>Mi mochila</p>
          <PageTitle lead="Buenas," accent={name} className={styles.title} />
          <p className={styles.privacy}>
            <LockKeyhole aria-hidden="true" className="size-4 shrink-0" />
            Tu mochila es privada: solo la ves vos
          </p>
          <div className={styles.summary}>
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
          sizes="(max-width: 767px) 110px, 550px"
          className={styles.illustration}
          priority
        />
      </header>
      <FollowedSubjects />
      <div className={styles.columns}>
        <MochilaNews />
        <div className={`min-w-0 ${styles.mainColumn}`}>
          <ContinueStudying />
          <SavedMaterials />
          <Collections />
        </div>
        <aside className={`grid min-w-0 content-start gap-6 ${styles.sideColumn}`}>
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
