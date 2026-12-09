'use client';
import { useCallback, useState } from 'react';
import Link from 'next/link';
import { Bookmark } from 'lucide-react';
import { EmptyState } from '@/components/ui/shadcn';
import { listNotices, saveNotice, noticePath, intents } from '@/lib/classifieds-client';
import { ReadState, usePrivateRead } from './private-space-read';
import { spaceControl } from './SpaceTabs';
import styles from './MochilaPage.module.css';

export type SavedKind = 'resources' | 'tutoring' | 'items';
export function SavedTypesTabs({
  selected,
  onChange,
  total,
}: {
  selected: SavedKind;
  onChange: (kind: SavedKind) => void;
  total?: number;
}) {
  const tabs = [
    { id: 'resources' as const, label: total === undefined ? 'Recursos' : `Recursos ${total}` },
    { id: 'tutoring' as const, label: 'Tutorías' },
    { id: 'items' as const, label: 'Clasificados' },
  ];
  return (
    <div role="tablist" aria-label="Tipos de guardados" className="flex flex-wrap gap-1">
      {tabs.map((tab, index) => (
        <button
          key={tab.id}
          id={`saved-${tab.id}-tab`}
          type="button"
          role="tab"
          className={styles.savedTab}
          aria-selected={selected === tab.id}
          aria-controls={`saved-${tab.id}`}
          tabIndex={selected === tab.id ? 0 : -1}
          onClick={() => onChange(tab.id)}
          onKeyDown={(event) => {
            const next =
              event.key === 'ArrowRight'
                ? (index + 1) % 3
                : event.key === 'ArrowLeft'
                  ? (index + 2) % 3
                  : event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                      ? 2
                      : null;
            if (next !== null) {
              event.preventDefault();
              onChange(tabs[next].id);
              document.getElementById(`saved-${tabs[next].id}-tab`)?.focus();
            }
          }}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function SavedNoticeList({ kind }: { kind: 'tutoring' | 'items' }) {
  const [offset, setOffset] = useState(0);
  const [visibleCount, setVisibleCount] = useState(6);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const label = kind === 'tutoring' ? 'tutorías' : 'clasificados';
  const load = useCallback(async () => {
    const data = await listNotices(
      new URLSearchParams({ saved: 'true', tab: kind, offset: String(offset) }),
    );
    return offset > 0 && data.items.length === 0
      ? {
          ...(await listNotices(new URLSearchParams({ saved: 'true', tab: kind, offset: '0' }))),
          offset: 0,
        }
      : { ...data, offset };
  }, [kind, offset]);
  const read = usePrivateRead(load);
  const remove = async (id: string) => {
    setBusy(id);
    setError(false);
    try {
      await saveNotice(id, false);
      read.refresh();
      document.getElementById('saved-title')?.focus();
    } catch {
      setError(true);
    } finally {
      setBusy(null);
    }
  };
  return (
    <div id={`saved-${kind}`} role="tabpanel" aria-labelledby={`saved-${kind}-tab`}>
      {error ? (
        <p role="alert" className="mb-3 text-sm text-destructive-ink">
          No pudimos confirmar que se quitó el aviso. Probá de nuevo.
        </p>
      ) : null}
      <ReadState name={`Guardados de ${label}`} read={read}>
        {({ items, nextOffset, offset: currentOffset }) =>
          items.length ? (
            <>
              <ul aria-label={`${kind === 'tutoring' ? 'Tutorías' : 'Clasificados'} guardados`}>
                {items.slice(0, visibleCount).map((notice) => (
                  <li
                    key={notice.id}
                    className="flex min-w-0 items-center gap-3 border-b border-line py-3 last:border-0"
                  >
                    <Link
                      className={`${styles.rowLink} min-w-0 flex-1 !py-1`}
                      href={noticePath(notice.id)}
                    >
                      <span className="block break-words">{notice.title}</span>
                      <span className="mt-1 block text-sm font-normal text-muted-foreground">
                        {intents[notice.intent]}
                      </span>
                    </Link>
                    <button
                      type="button"
                      className={styles.bookmark}
                      disabled={busy !== null}
                      aria-label={`Quitar de Guardados: ${notice.title}`}
                      onClick={() => void remove(notice.id)}
                    >
                      <Bookmark aria-hidden="true" className="size-4" fill="currentColor" />
                    </button>
                  </li>
                ))}
              </ul>
              <nav aria-label={`Más ${label} guardados`} className="mt-3 flex flex-wrap gap-2">
                {currentOffset > 0 ? (
                  <button
                    type="button"
                    className={spaceControl}
                    onClick={() => {
                      setVisibleCount(6);
                      setOffset(0);
                      read.retry();
                    }}
                  >
                    Volver al inicio
                  </button>
                ) : null}
                {visibleCount < items.length || nextOffset !== null ? (
                  <button
                    type="button"
                    className={spaceControl}
                    onClick={() => {
                      if (visibleCount < items.length) setVisibleCount((count) => count + 6);
                      else if (nextOffset !== null) {
                        setVisibleCount(6);
                        setOffset(nextOffset);
                        read.retry();
                      }
                    }}
                  >
                    Ver más {label}
                  </button>
                ) : null}
              </nav>
            </>
          ) : (
            <EmptyState
              heading={`Todavía no guardaste ${label}`}
              description="Guardá los avisos que quieras volver a consultar. Esta lista es privada."
              action={
                <Link className={spaceControl} href={`/clasificados?tab=${kind}`}>
                  Explorar {label}
                </Link>
              }
            />
          )
        }
      </ReadState>
    </div>
  );
}
