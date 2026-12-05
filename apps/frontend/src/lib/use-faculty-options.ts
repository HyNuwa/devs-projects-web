'use client';

import { useEffect, useState } from 'react';
import { getInstitutions } from './study-plans-client';

export type FacultyOption = { id: string; label: string };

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
