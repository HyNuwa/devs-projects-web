import { api } from './api';
import { getApiError } from './apiHelpers';
import { safeReturnPath } from './auth-return-path';
import type { CareerPage } from './catalog-client';
import { MOCHILA_SUBJECTS_CHANGED } from './mochila-news-client';
import { getMyCareers, replaceMyCareers } from './study-plans-client';
import { setSubjectFollowed } from './subject-follows-client';
import { useUbicacionStore } from '@/stores/ubicacionStore';

export function onboardingHref(destination: string | null | undefined) {
  const path = safeReturnPath(destination);
  return path === '/' ? '/onboarding' : `/onboarding?redirect=${encodeURIComponent(path)}`;
}

/** Start a fresh private page with the exact destination, including its fragment. */
export function continueAfterOnboarding(destination: string) {
  window.location.assign(safeReturnPath(destination));
}

/** Client-side read of the same published catalog used by carrera browsing. */
export async function getOnboardingCareer(university: string, faculty: string, career: string) {
  const path = [university, faculty, career]
    .map((part) => encodeURIComponent(part.toLowerCase()))
    .join('/');
  let { data } = await api.get<CareerPage | { redirect: string }>(`/institutions/browse/${path}`);
  // Catalog renames keep their aliases. Resolve one known local career target,
  // never an arbitrary URL or an unbounded redirect chain.
  if ('redirect' in data && /^\/universidades\/[^/?#]+\/[^/?#]+\/[^/?#]+$/.test(data.redirect)) {
    const response = await api.get<CareerPage | { redirect: string }>(
      data.redirect.replace('/universidades/', '/institutions/browse/'),
    );
    data = response.data;
  }
  return 'redirect' in data ? null : data;
}

/** Additive setup: existing declarations, statuses and follows are never removed. */
export async function saveAcademicSetup(careerId: string, subjectIds: string[]) {
  try {
    // Read immediately before replacement, rather than overwriting a mount-time snapshot.
    let careers = await getMyCareers();
    if (!careers.some((entry) => entry.careerId === careerId)) {
      if (careers.length >= 10) {
        throw new Error('Ya tenés 10 carreras. Gestioná tus carreras desde Configuración.');
      }
      careers = await replaceMyCareers([
        ...careers.map(({ careerId, status }) => ({ careerId, status })),
        { careerId, status: 'ACTIVE' },
      ]);
    }
    useUbicacionStore.getState().setMyCareers(careers);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Ya tenés 10 carreras.')) throw error;
    if (error && typeof error === 'object' && 'response' in error && error.response) {
      throw new Error(getApiError(error));
    }
    throw new Error('No pudimos guardar tu carrera. Revisá tu conexión y probá de nuevo.');
  }

  try {
    for (const id of new Set(subjectIds)) await setSubjectFollowed(id, true);
  } catch {
    throw new Error(
      'Tu carrera quedó guardada, pero no pudimos seguir todas las materias. Probá de nuevo: no se duplican.',
    );
  } finally {
    // Also refresh cached news after a partial save; successful follows are already persisted.
    if (subjectIds.length) window.dispatchEvent(new Event(MOCHILA_SUBJECTS_CHANGED));
  }
}
