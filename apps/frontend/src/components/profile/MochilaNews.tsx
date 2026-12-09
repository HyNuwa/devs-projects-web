'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { FileText, GraduationCap, Heart, MessageSquareText } from 'lucide-react';
import { EmptyState } from '@/components/ui/shadcn';
import {
  getMochilaNews,
  recordMochilaVisit,
  MOCHILA_SUBJECTS_CHANGED,
  type MochilaNewsItem,
  type MochilaImpact,
} from '@/lib/mochila-news-client';
import { ReadState, usePrivateRead } from './private-space-read';
import { spaceControl } from './SpaceTabs';
import styles from './MochilaPage.module.css';

const kinds = {
  MATERIAL: { label: 'Material', Icon: FileText, color: 'bg-secondary' },
  COURSE_REVIEW: { label: 'Cursada', Icon: MessageSquareText, color: 'bg-pastel-pink' },
  EXAM_EXPERIENCE: { label: 'Final', Icon: GraduationCap, color: 'bg-pastel-green' },
};
const materialHref = (id: string) => `/buscar?archivo=${encodeURIComponent(id)}`;
const newsHref = (item: MochilaNewsItem) =>
  item.kind === 'MATERIAL'
    ? materialHref(item.id)
    : `/${item.kind === 'COURSE_REVIEW' ? 'resenas' : 'finales'}/${encodeURIComponent(item.id)}`;
const dateLabel = (date: string) =>
  new Intl.DateTimeFormat('es-AR', {
    day: 'numeric',
    month: 'short',
    timeZone: 'America/Argentina/Jujuy',
  }).format(new Date(date));

export function MochilaNews() {
  const [page, setPage] = useState(1);
  useEffect(() => {
    const resetPage = () => setPage(1);
    window.addEventListener(MOCHILA_SUBJECTS_CHANGED, resetPage);
    return () => window.removeEventListener(MOCHILA_SUBJECTS_CHANGED, resetPage);
  }, []);
  const load = useCallback(() => getMochilaNews(page), [page]);
  const news = usePrivateRead(load, MOCHILA_SUBJECTS_CHANGED);
  // One successful visit per committed mount, including StrictMode effect replay.
  // Retry failed requests, but pagination and news refresh never consume impact.
  const [visit] = useState(() => {
    let result: Promise<MochilaImpact> | undefined;
    return () =>
      (result ??= recordMochilaVisit().catch((error: unknown) => {
        result = undefined;
        throw error;
      }));
  });
  const impact = usePrivateRead(visit);
  const empty =
    news.state.status === 'ready' &&
    news.state.data.meta.total === 0 &&
    impact.state.status === 'ready' &&
    impact.state.data.total === 0;
  return (
    <section aria-labelledby="mochila-news-title" className={`${styles.panel} ${styles.newsPanel}`}>
      <h2 id="mochila-news-title" className={styles.sectionTitle}>
        Novedades de tus materias
      </h2>
      <p className="mb-3 text-sm text-muted-foreground">
        Publicaciones nuevas desde tu última visita a cada materia.
      </p>
      <ReadState name="Novedades de tus materias" read={news}>
        {({ data, meta }) =>
          data.length ? (
            <>
              <ul className={styles.rows} aria-label="Publicaciones nuevas">
                {data.map((item) => {
                  const { label, Icon, color } = kinds[item.kind];
                  return (
                    <li key={`${item.kind}:${item.id}`} className="py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border-[1.5px] border-foreground px-2 py-1 font-bold ${color}`}
                        >
                          <Icon aria-hidden="true" className="size-4" />
                          {label}
                        </span>
                        <time className="text-muted-foreground" dateTime={item.createdAt}>
                          {dateLabel(item.createdAt)}
                        </time>
                      </div>
                      <Link className={`${styles.rowLink} !py-2`} href={newsHref(item)}>
                        <span className="block">{item.title}</span>
                        <span className="mt-1 block text-sm text-link">{item.subject.name}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              {meta.totalPages > 1 ? (
                <nav
                  aria-label="Páginas de novedades"
                  className="mt-3 flex flex-wrap items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    className={spaceControl}
                    disabled={meta.page === 1 || page !== meta.page}
                    onClick={() => setPage(meta.page - 1)}
                  >
                    Anterior
                  </button>
                  <span className="text-sm text-muted-foreground">
                    {meta.page} de {meta.totalPages}
                  </span>
                  <button
                    type="button"
                    className={spaceControl}
                    disabled={meta.page === meta.totalPages || page !== meta.page}
                    onClick={() => setPage(meta.page + 1)}
                  >
                    Siguiente
                  </button>
                </nav>
              ) : null}
            </>
          ) : empty ? null : (
            <p className="py-3 text-sm text-muted-foreground">
              No hay publicaciones nuevas de tus materias seguidas.
            </p>
          )
        }
      </ReadState>
      <ReadState name="Impacto de tus aportes" read={impact}>
        {({ items, total }) =>
          items.some((item) => item.count > 0) ? (
            <div className="mt-4 border-t border-line pt-4">
              <h3 className="text-base font-extrabold">Tu aporte ayuda</h3>
              <ul className={styles.rows} aria-label="Impacto privado de tus aportes">
                {items
                  .filter((item) => item.count > 0)
                  .map((item) => (
                    <li key={item.id} className="py-3">
                      <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-foreground bg-pastel-pink px-2 py-1 text-sm font-bold">
                        <Heart aria-hidden="true" className="size-4" />
                        Tu aporte
                      </span>
                      <Link className={`${styles.rowLink} !py-2`} href={materialHref(item.id)}>
                        <span className="block">
                          Tu «{item.title}» le sirvió a {item.count}{' '}
                          {item.count === 1 ? 'persona' : 'personas'}
                          {item.firstVisit ? '' : ' más'}
                        </span>
                        <span className="mt-1 block text-sm text-link">{item.subject.name}</span>
                      </Link>
                      <p className="text-sm text-muted-foreground">
                        {item.firstVisit ? 'Total actual.' : 'Desde tu visita anterior a Mochila.'}
                      </p>
                    </li>
                  ))}
              </ul>
              {total > items.length ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  {total - items.length}{' '}
                  {total - items.length === 1 ? 'aporte adicional' : 'aportes adicionales'} con
                  actividad.
                </p>
              ) : null}
              <Link className={`${spaceControl} mt-3 w-full`} href="/mi-espacio/aportes">
                Ver Mis aportes
              </Link>
            </div>
          ) : null
        }
      </ReadState>
      {empty ? (
        <EmptyState
          className="border-0 px-0"
          heading="Estás al día"
          description="Las publicaciones nuevas de tus materias y el impacto positivo de tus aportes aparecen acá. Solo vos ves este espacio."
          action={
            <Link className={`${spaceControl} w-full`} href="/universidades">
              Explorar materias
            </Link>
          }
        />
      ) : null}
    </section>
  );
}
