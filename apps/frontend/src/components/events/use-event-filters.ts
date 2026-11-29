'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

import { loginHrefForReturnPath } from '@/lib/auth-return-path';
import { useAuthStore } from '@/stores/authStore';
import { useUbicacionStore } from '@/stores/ubicacionStore';

import { type ListingFilters, listingSearch, readListingFilters } from './listing-filters';

/** The device «¿Qué estudiás?» choice reaches the API only for a UNJu facultad. */
const UNJU_SHORT_NAME = 'UNJU';

/**
 * The «Listing filters» of the URL for the current viewer, shared by `/eventos`
 * and `/eventos/calendario`. The viewer's facultad is the signed-in student's
 * carreras, or the «¿Qué estudiás?» choice of a signed-out visitor, sent as
 * `faculty`; Mi facultad applies only with one. `apply` replaces the URL with
 * `hrefFor(next)`; `applyNeedingSession` sends a signed-out visitor to sign in
 * and back there, as Guardados and «Me interesan» need a session.
 */
export function useEventFilters(hrefFor: (filters: ListingFilters) => string) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const authLoading = useAuthStore((state) => state.isLoading);
  const loadUbicacion = useUbicacionStore((store) => store.load);
  const ubicacion = useUbicacionStore((store) => store.ubicacion);
  const myCareers = useUbicacionStore((store) => store.myCareers);
  const ubicacionReady = useUbicacionStore((store) => store.ready);

  useEffect(() => {
    if (!authLoading) void loadUbicacion(Boolean(user));
  }, [authLoading, loadUbicacion, user]);

  const signedIn = Boolean(user);
  const deviceFaculty =
    !signedIn && ubicacion?.universityShortName.toUpperCase() === UNJU_SHORT_NAME
      ? ubicacion.facultyShortName
      : undefined;
  const hasFaculty = signedIn ? myCareers.length > 0 : deviceFaculty !== undefined;

  const urlFilters = readListingFilters(searchParams);
  const filters: ListingFilters = { ...urlFilters, mine: urlFilters.mine && hasFaculty };
  const request = listingSearch(filters);
  if (deviceFaculty) request.set('faculty', deviceFaculty);

  const apply = (next: ListingFilters) => router.replace(hrefFor(next), { scroll: false });
  const applyNeedingSession = (next: ListingFilters) => {
    if (signedIn) apply(next);
    else router.push(loginHrefForReturnPath(hrefFor(next)));
  };

  return {
    signedIn,
    viewerId: user?.id ?? '',
    viewerReady: !authLoading && ubicacionReady,
    deviceFaculty,
    hasFaculty,
    filters,
    needsSession: !signedIn && (filters.saved || filters.interested),
    /** The filters and the device facultad, as the API takes them. */
    requestSearch: request.toString(),
    apply,
    applyNeedingSession,
  };
}
