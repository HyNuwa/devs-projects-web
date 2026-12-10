import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api';
import { getMyCareers, replaceMyCareers, type DeclaredCareer } from './study-plans-client';
import { setSubjectFollowed } from './subject-follows-client';
import {
  continueAfterOnboarding,
  getOnboardingCareer,
  onboardingHref,
  saveAcademicSetup,
} from './onboarding-client';

vi.mock('./api', () => ({ api: { get: vi.fn() } }));
vi.mock('./study-plans-client', () => ({ getMyCareers: vi.fn(), replaceMyCareers: vi.fn() }));
vi.mock('./subject-follows-client', () => ({ setSubjectFollowed: vi.fn() }));
vi.mock('@/stores/ubicacionStore', () => ({
  useUbicacionStore: { getState: () => ({ setMyCareers: vi.fn() }) },
}));

const declared = (id: string, status: DeclaredCareer['status'] = 'ACTIVE'): DeclaredCareer => ({
  careerId: id,
  status,
  declaredAt: '2026-01-01',
  career: { id, name: id, code: id },
  faculty: { id: 'fi', name: 'Ingeniería', shortName: 'FI' },
  university: { id: 'unju', name: 'Jujuy', shortName: 'UNJU' },
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getMyCareers).mockResolvedValue([]);
  vi.mocked(replaceMyCareers).mockResolvedValue([declared('new')]);
  vi.mocked(setSubjectFollowed).mockResolvedValue({ following: true });
});

describe('academic onboarding persistence', () => {
  it('preserves freshly read careers and statuses and only adds selected follows', async () => {
    vi.mocked(getMyCareers).mockResolvedValue([declared('finished', 'COMPLETED')]);
    await saveAcademicSetup('new', ['subject-1', 'subject-2']);
    expect(replaceMyCareers).toHaveBeenCalledWith([
      { careerId: 'finished', status: 'COMPLETED' },
      { careerId: 'new', status: 'ACTIVE' },
    ]);
    expect(vi.mocked(setSubjectFollowed).mock.calls).toEqual([
      ['subject-1', true],
      ['subject-2', true],
    ]);
  });

  it('does not replace or reactivate an existing declaration', async () => {
    vi.mocked(getMyCareers).mockResolvedValue([declared('new', 'DROPPED')]);
    await saveAcademicSetup('new', []);
    expect(replaceMyCareers).not.toHaveBeenCalled();
    expect(setSubjectFollowed).not.toHaveBeenCalled();
  });

  it('blocks an eleventh career before any writes', async () => {
    vi.mocked(getMyCareers).mockResolvedValue(
      Array.from({ length: 10 }, (_, i) => declared(`${i}`)),
    );
    await expect(saveAcademicSetup('new', ['subject-1'])).rejects.toThrow(/10 carreras/);
    expect(replaceMyCareers).not.toHaveBeenCalled();
    expect(setSubjectFollowed).not.toHaveBeenCalled();
  });

  it('does not follow subjects after a career write fails', async () => {
    vi.mocked(replaceMyCareers).mockRejectedValue(new Error('offline'));
    await expect(saveAcademicSetup('new', ['subject-1'])).rejects.toThrow(/carrera/);
    expect(setSubjectFollowed).not.toHaveBeenCalled();
  });

  it('preserves a catalog validation error instead of suggesting a connection retry', async () => {
    vi.mocked(replaceMyCareers).mockRejectedValue({
      response: { status: 400, data: { message: 'Alguna de las carreras no existe.' } },
    });
    await expect(saveAcademicSetup('new', ['subject-1'])).rejects.toThrow(
      'Alguna de las carreras no existe.',
    );
    expect(setSubjectFollowed).not.toHaveBeenCalled();
  });

  it('reports partial success and safely retries against the saved declaration', async () => {
    vi.mocked(setSubjectFollowed).mockRejectedValueOnce(new Error('offline'));
    await expect(saveAcademicSetup('new', ['subject-1'])).rejects.toThrow(/carrera quedó guardada/);
    vi.mocked(getMyCareers).mockResolvedValue([declared('new')]);
    await saveAcademicSetup('new', ['subject-1']);
    expect(replaceMyCareers).toHaveBeenCalledTimes(1);
    expect(setSubjectFollowed).toHaveBeenLastCalledWith('subject-1', true);
  });
});

describe('onboarding paths and catalog', () => {
  it.each([
    ['/mi-espacio/configuracion#mi-carrera', '/mi-espacio/configuracion#mi-carrera'],
    ['https://evil.example', '/'],
  ])('starts a fresh document at the safe destination %s', (destination, expected) => {
    const assign = vi.fn();
    vi.stubGlobal('window', { location: { assign } });
    try {
      continueAfterOnboarding(destination);
      expect(assign).toHaveBeenCalledExactlyOnceWith(expected);
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it.each(['https://evil.example', '//evil.example', '/safe/..//evil.example'])(
    'sanitizes %s',
    (path) => {
      expect(onboardingHref(path)).toBe('/onboarding');
    },
  );
  it('carries a safe contribution destination', () => {
    expect(onboardingHref('/materiales/nuevo?subjectId=abc#archivo')).toBe(
      '/onboarding?redirect=%2Fmateriales%2Fnuevo%3FsubjectId%3Dabc%23archivo',
    );
  });
  it('follows a renamed catalog entry without leaving the career endpoint', async () => {
    vi.mocked(api.get)
      .mockResolvedValueOnce({ data: { redirect: '/universidades/unju/fi/nueva' } })
      .mockResolvedValueOnce({ data: { career: { id: 'new' }, subjects: [], optativas: [] } });
    expect(await getOnboardingCareer('UNJU', 'FI', 'II')).toMatchObject({ career: { id: 'new' } });
    expect(api.get).toHaveBeenNthCalledWith(1, '/institutions/browse/unju/fi/ii');
    expect(api.get).toHaveBeenNthCalledWith(2, '/institutions/browse/unju/fi/nueva');
  });

  it('does not follow malformed aliases or loop on repeated redirects', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { redirect: '/universidades/renamed' } });
    expect(await getOnboardingCareer('UNJU', 'FI', 'II')).toBeNull();
    expect(api.get).toHaveBeenCalledTimes(1);
    vi.mocked(api.get).mockClear();
    vi.mocked(api.get).mockResolvedValue({ data: { redirect: '/universidades/unju/fi/ii' } });
    expect(await getOnboardingCareer('UNJU', 'FI', 'II')).toBeNull();
    expect(api.get).toHaveBeenCalledTimes(2);
  });
});
