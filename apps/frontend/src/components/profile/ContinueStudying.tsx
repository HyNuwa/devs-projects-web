'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { EmptyState, Button } from '@/components/ui/shadcn';
import { MaterialCard } from '@/components/subjects/subject-hub-parts';
import { MaterialPreviewDialog } from '@/components/discovery/MaterialPreviewDialog';
import { getStudyHistory, type StudyHistoryEntry } from '@/lib/study-history-client';
import { ReadState, usePrivateRead } from './private-space-read';

function openedLabel(iso: string, now: number) {
  const elapsed = Math.max(0, now - Date.parse(iso));
  if (elapsed < 60_000) return 'Abierto recién';
  if (elapsed < 3_600_000) return `Abierto hace ${Math.floor(elapsed / 60_000)} min`;
  if (elapsed < 86_400_000) return `Abierto hace ${Math.floor(elapsed / 3_600_000)} h`;
  return `Abierto el ${new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium' }).format(new Date(iso))}`;
}

export function ContinueStudying() {
  const read = usePrivateRead(getStudyHistory);
  const [now] = useState(Date.now);
  const [selected, setSelected] = useState<StudyHistoryEntry | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const pendingFocus = useRef<string | null>(null);
  useEffect(() => {
    const id = pendingFocus.current;
    if (!id || read.state.status === 'loading') return;
    const scope = sectionRef.current;
    const target =
      read.state.status === 'error'
        ? scope?.querySelector<HTMLButtonElement>(
            'button[aria-label="Reintentar Continuar estudiando"]',
          )
        : (document.getElementById(id) ??
          scope?.querySelector<HTMLButtonElement>('button[id^="continue-"]') ??
          scope);
    target?.focus();
    pendingFocus.current = null;
  }, [read.state]);
  return (
    <section
      ref={sectionRef}
      tabIndex={-1}
      aria-labelledby="continue-studying-title"
      className="mb-6 min-w-0 rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
    >
      <h2 id="continue-studying-title" className="text-2xl font-extrabold tracking-tight">
        Continuar estudiando
      </h2>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">Lo último que abriste.</p>
      <ReadState read={read} name="Continuar estudiando">
        {(entries) =>
          entries.length ? (
            <ul
              aria-label="Materiales recientes"
              tabIndex={0}
              className="grid auto-cols-[84%] grid-flow-col grid-rows-[repeat(5,auto)] snap-x snap-mandatory gap-4 overflow-x-auto rounded-xl p-1 pb-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring sm:auto-cols-auto sm:grid-flow-row sm:grid-cols-3 sm:overflow-visible"
            >
              {entries.slice(0, 3).map((entry) => (
                <li
                  key={entry.material.id}
                  className="row-span-5 grid snap-start grid-rows-subgrid"
                >
                  <MaterialCard
                    material={entry.material}
                    showSubject
                    headerAside={
                      <time
                        dateTime={entry.openedAt}
                        className="min-w-0 max-w-28 self-center text-right text-sm leading-snug text-muted-foreground"
                      >
                        {openedLabel(entry.openedAt, now)}
                      </time>
                    }
                    action={
                      <Button
                        id={`continue-${entry.material.id}`}
                        aria-label={`Continuar ${entry.material.title}`}
                        onClick={() => setSelected(entry)}
                      >
                        Continuar <ArrowRight aria-hidden="true" className="size-4" />
                      </Button>
                    }
                  />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              heading="Todavía no abriste materiales"
              description="Cuando abras un material con tu cuenta, vas a encontrarlo acá para seguir estudiando. Solo vos podés ver este historial."
            />
          )
        }
      </ReadState>
      {selected ? (
        <MaterialPreviewDialog
          file={selected.material}
          focusTargetId={`continue-${selected.material.id}`}
          subjectName={selected.material.subject.name}
          open
          onRequestClose={() => {
            pendingFocus.current = `continue-${selected.material.id}`;
            setSelected(null);
            read.refresh();
          }}
        />
      ) : null}
    </section>
  );
}
