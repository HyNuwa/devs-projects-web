'use client';

import { useEffect, useState } from 'react';
import { api } from './api';

type SubjectOption = { id: string; name: string; code: string | null };

export function useClassifiedSubjects(enabled: boolean) {
  const [loaded, setLoaded] = useState<{
    subjects: SubjectOption[];
    status: 'loading' | 'failed' | 'ready';
  }>({ subjects: [], status: 'loading' });

  useEffect(() => {
    if (!enabled || loaded.status !== 'loading') return;
    let active = true;
    void api
      .get<SubjectOption[]>('/subjects')
      .then(({ data }) => {
        if (active) setLoaded({ subjects: data, status: 'ready' });
      })
      .catch(() => {
        if (active) setLoaded({ subjects: [], status: 'failed' });
      });
    return () => {
      active = false;
    };
  }, [enabled, loaded.status]);

  const retry = () => {
    setLoaded({ subjects: [], status: 'loading' });
  };
  return {
    subjects: loaded.subjects,
    subjectStatus: loaded.status,
    retrySubjects: loaded.status === 'failed' ? retry : undefined,
  };
}
