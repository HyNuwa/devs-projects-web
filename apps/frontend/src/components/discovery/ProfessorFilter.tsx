'use client';

import { useEffect, useState } from 'react';

import { FilterSearch } from '@/components/classifieds/FilterSearch';
import { Button, ErrorState } from '@/components/ui/shadcn';
import { api } from '@/lib/api';
import { getData } from '@/lib/apiHelpers';
import type { Paginated } from '@/types/material';
import type { Professor } from '@/types/professor';

export function useProfessorName(id?: string) {
  const [result, setResult] = useState<Pick<Professor, 'id' | 'name'>>();

  useEffect(() => {
    if (!id) return;
    const abort = new AbortController();
    void api
      .get<Professor>(`/professors/${id}`, { signal: abort.signal })
      .then((response) => {
        if (!abort.signal.aborted) setResult(getData(response));
      })
      .catch(() => undefined);
    return () => abort.abort();
  }, [id]);

  return result?.id === id ? result?.name : undefined;
}

type SearchResult =
  { query: string; status: 'ready'; professors: Professor[] } | { query: string; status: 'error' };

export function ProfessorFilter({
  id,
  className,
  value,
  onChange,
}: {
  id: string;
  className: string;
  value?: string;
  onChange: (value: string | undefined) => void;
}) {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<SearchResult>();
  const [retry, setRetry] = useState(0);
  const name = useProfessorName(value);
  const search = query.trim();

  useEffect(() => {
    if (!search) return;
    const abort = new AbortController();
    const timer = window.setTimeout(() => {
      void api
        .get<Paginated<Professor>>('/professors', {
          params: { search, limit: 6 },
          signal: abort.signal,
        })
        .then((response) => {
          if (!abort.signal.aborted)
            setResult({ query: search, status: 'ready', professors: getData(response).data });
        })
        .catch(() => {
          if (!abort.signal.aborted) setResult({ query: search, status: 'error' });
        });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      abort.abort();
    };
  }, [retry, search]);

  const current = search && result?.query === search ? result : undefined;
  const options =
    current?.status === 'ready'
      ? current.professors.map(({ id, name }) => ({ id, label: name }))
      : [];

  return (
    <FilterSearch
      ariaLabel="Profesor/a"
      className={className}
      id={id}
      initialValue=""
      maxLength={150}
      options={options}
      placeholder="Buscá un profesor…"
      selectedLabel={name ?? 'Profesor/a seleccionado'}
      remote={{
        value,
        onSelect: onChange,
        onQuery: setQuery,
        feedback:
          current?.status === 'error' ? (
            <ErrorState
              action={
                <Button
                  onClick={() => {
                    document.getElementById(id)?.focus();
                    setResult(undefined);
                    setRetry((value) => value + 1);
                  }}
                  variant="outline"
                >
                  Reintentar
                </Button>
              }
              className="relative z-10 mt-1.5 min-h-0 flex-col p-3 text-center [&_[data-status-icon]]:hidden"
              heading="No pudimos buscar profesores"
            />
          ) : search && !options.length ? (
            <p
              className="absolute inset-x-0 top-full z-40 mt-1.5 rounded-xl border border-border bg-card px-3 py-2 text-sm font-normal text-muted-foreground shadow-pop"
              role="status"
            >
              {current?.status === 'ready' ? 'No encontramos profesores' : 'Buscando profesores…'}
            </p>
          ) : null,
      }}
    />
  );
}
