'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { LoadingState } from '@/components/ui/shadcn';
import { spaceControl } from './SpaceTabs';

export type Remote<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T };

export function usePrivateRead<T>(read: () => Promise<T>, refreshEvent?: string) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<Remote<T>>({ status: 'loading' });
  useEffect(() => {
    if (!refreshEvent) return;
    const refresh = () => setAttempt((value) => value + 1);
    window.addEventListener(refreshEvent, refresh);
    return () => window.removeEventListener(refreshEvent, refresh);
  }, [refreshEvent]);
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
    refresh: () => setAttempt((value) => value + 1),
    retry: () => {
      setState({ status: 'loading' });
      setAttempt((value) => value + 1);
    },
  };
}

export function ReadState<T>({
  read,
  name,
  children,
}: {
  read: Pick<ReturnType<typeof usePrivateRead<T>>, 'state' | 'retry'>;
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
