'use client';

import { MOCHILA_SUBJECTS_CHANGED } from '@/lib/mochila-news-client';
import { useState } from 'react';
import Link from 'next/link';
import { FileText, X } from 'lucide-react';
import { EmptyState } from '@/components/ui/shadcn';
import { getFollowedSubjects, setSubjectFollowed } from '@/lib/subject-follows-client';
import { ReadState, usePrivateRead, type Remote } from './private-space-read';
import { spaceControl } from './SpaceTabs';
import styles from './FollowedSubjects.module.css';

export function FollowedSubjects() {
  const read = usePrivateRead(getFollowedSubjects);
  const [later, setLater] = useState<Remote<
    Awaited<ReturnType<typeof getFollowedSubjects>>
  > | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [page, setPage] = useState(1);
  const load = async (next: number) => {
    setLater({ status: 'loading' });
    try {
      const data = await getFollowedSubjects(next);
      setLater({ status: 'ready', data });
    } catch {
      setLater({ status: 'error' });
    } finally {
      setPage(next);
    }
  };
  const unfollow = async (id: string) => {
    setRemoving(id);
    setError(false);
    try {
      await setSubjectFollowed(id, false);
      window.dispatchEvent(new Event(MOCHILA_SUBJECTS_CHANGED));
      await load(1);
    } catch {
      setError(true);
    } finally {
      setRemoving(null);
    }
  };
  return (
    <section aria-labelledby="followed-subjects-title" className={styles.section}>
      <div className={styles.heading}>
        <div>
          <h2 id="followed-subjects-title">Materias que sigo</h2>
          <p>Recursos y experiencias nuevas desde tu última visita.</p>
        </div>
        <Link className={spaceControl} href="/universidades">
          Explorar materias
        </Link>
      </div>
      {error ? (
        <p role="alert" className="mb-3 text-sm text-destructive-ink">
          No pudimos dejar de seguir la materia. Sigue en tu mochila.
        </p>
      ) : null}
      <ReadState
        name="Materias que sigo"
        read={{
          state: later ?? read.state,
          retry: () => {
            if (later) void load(page);
            else read.retry();
          },
        }}
      >
        {({ data, meta }) =>
          data.length ? (
            <>
              <ul className={styles.grid}>
                {data.map(({ subject, resourceCount, noveltyCount }) => (
                  <li key={subject.id} className={styles.tile}>
                    <Link
                      className={styles.link}
                      href={`/materias/${encodeURIComponent(subject.code)}`}
                    >
                      <span className={styles.code}>{subject.code}</span>
                      <span className={noveltyCount ? styles.new : styles.current}>
                        {noveltyCount
                          ? `${noveltyCount} ${noveltyCount === 1 ? 'novedad' : 'novedades'}`
                          : 'Al día'}
                      </span>
                      <strong>{subject.name}</strong>
                      <span className={styles.count}>
                        <FileText aria-hidden="true" size={16} />
                        {resourceCount} {resourceCount === 1 ? 'recurso' : 'recursos'}
                      </span>
                    </Link>
                    <button
                      className={styles.remove}
                      disabled={removing !== null}
                      onClick={() => void unfollow(subject.id)}
                      aria-label={`Dejar de seguir ${subject.name}`}
                      type="button"
                    >
                      <X aria-hidden="true" size={16} />
                    </button>
                  </li>
                ))}
              </ul>
              {meta.totalPages > 1 ? (
                <nav
                  aria-label="Páginas de materias seguidas"
                  className="mt-4 flex flex-wrap items-center gap-3"
                >
                  <button
                    className={spaceControl}
                    type="button"
                    disabled={page === 1}
                    onClick={() => void load(page - 1)}
                  >
                    Anterior
                  </button>
                  <span className="text-sm text-muted-foreground">
                    {page} de {meta.totalPages}
                  </span>
                  <button
                    className={spaceControl}
                    type="button"
                    disabled={page === meta.totalPages}
                    onClick={() => void load(page + 1)}
                  >
                    Siguiente
                  </button>
                </nav>
              ) : null}
            </>
          ) : (
            <EmptyState
              heading="Todavía no seguís materias"
              description="Seguí una materia desde su página para encontrarla acá. Solo vos podés ver esta lista."
            />
          )
        }
      </ReadState>
    </section>
  );
}
