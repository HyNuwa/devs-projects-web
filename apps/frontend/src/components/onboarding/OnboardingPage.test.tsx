import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getInstitutions, type InstitutionTree } from '@/lib/study-plans-client';
import {
  continueAfterOnboarding,
  getOnboardingCareer,
  saveAcademicSetup,
} from '@/lib/onboarding-client';
import type { CareerPage } from '@/lib/catalog-client';
import { OnboardingPage } from './OnboardingPage';

const session = vi.hoisted(() => ({
  user: { id: 'student', role: 'USER' } as { id: string; role: string } | null,
  push: vi.fn(),
  replace: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: session.push, replace: session.replace }),
}));
vi.mock('@/stores/authStore', () => ({
  useAuthStore: (select: (s: unknown) => unknown) =>
    select({ user: session.user, isLoading: false }),
}));
vi.mock('@/lib/study-plans-client', () => ({ getInstitutions: vi.fn() }));
vi.mock('@/lib/onboarding-client', () => ({
  continueAfterOnboarding: vi.fn(),
  getOnboardingCareer: vi.fn(),
  saveAcademicSetup: vi.fn(),
}));

const career = {
  id: 'ii',
  name: 'Ingeniería Informática',
  code: 'II',
  studyPlans: [{ id: 'p', name: 'Plan 2023', code: 'II-23' }],
};
const tree: InstitutionTree = [
  {
    id: 'u',
    name: 'Universidad Nacional de Jujuy',
    shortName: 'UNJU',
    faculties: [
      {
        id: 'f',
        name: 'Facultad de Ingeniería',
        shortName: 'FI',
        careers: [career, { ...career, id: 'ind', name: 'Ingeniería Industrial', code: 'IND' }],
      },
    ],
  },
];
const details: CareerPage = {
  university: { id: 'u', name: 'UNJU', shortName: 'UNJU', slug: 'unju' },
  faculty: { id: 'f', name: 'Ingeniería', shortName: 'FI', slug: 'fi' },
  career: { ...career, slug: 'ii', planUrl: null, years: 2, credits: 0, subjectCount: 2 },
  subjects: [
    {
      id: 's1',
      code: '01',
      name: 'Álgebra',
      year: 1,
      semester: 1,
      credits: null,
      materialCount: 0,
    },
    {
      id: 's2',
      code: '02',
      name: 'Probabilidades',
      year: 2,
      semester: 2,
      credits: null,
      materialCount: 3,
    },
  ],
  optativas: [],
};

afterEach(cleanup);
beforeEach(() => {
  vi.resetAllMocks();
  session.user = { id: 'student', role: 'USER' };
  vi.mocked(getInstitutions).mockResolvedValue(tree);
  vi.mocked(getOnboardingCareer).mockResolvedValue(details);
  vi.mocked(saveAcademicSetup).mockResolvedValue(undefined);
});

async function chooseCareer() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('radio', { name: 'Ingeniería Informática' }));
  await screen.findByRole('checkbox', { name: /Álgebra/ });
  return user;
}

describe('optional academic onboarding', () => {
  it('requests no catalog or private data while signed out', () => {
    session.user = null;
    render(<OnboardingPage returnPath="/" />);
    expect(getInstitutions).not.toHaveBeenCalled();
    expect(screen.queryByRole('heading', { name: /Qué estudiás/ })).toBeNull();
  });

  it('shows real choices without plan names, and skip performs no writes', async () => {
    render(<OnboardingPage returnPath="/materiales/nuevo?subjectId=abc" />);
    await screen.findByRole('radio', { name: 'Ingeniería Informática' });
    expect(screen.getByLabelText('Universidad')).toHaveDisplayValue(
      'Universidad Nacional de Jujuy',
    );
    expect(screen.queryByText(/Plan 2023|49 materias|5 años/)).toBeNull();
    expect(screen.getByRole('link', { name: 'Completar después' })).toHaveAttribute(
      'href',
      '/materiales/nuevo?subjectId=abc',
    );
    expect(saveAcademicSetup).not.toHaveBeenCalled();
  });

  it('shows every catalog subject without plan or year selectors and saves the preview choices', async () => {
    render(<OnboardingPage returnPath="/materiales/nuevo" />);
    const user = await chooseCareer();
    await user.click(screen.getByRole('checkbox', { name: /Álgebra/ }));
    expect(screen.queryByRole('group', { name: /Filtrar materias por año/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Todos los años|\d.*año/i })).toBeNull();
    await user.click(screen.getByRole('checkbox', { name: /Probabilidades/ }));
    const preview = screen.getByRole('complementary', { name: 'Tu selección' });
    expect(within(preview).getByText('Álgebra')).toBeInTheDocument();
    expect(within(preview).getByText('Probabilidades')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Guardar y entrar' }));
    await waitFor(() => expect(continueAfterOnboarding).toHaveBeenCalledWith('/materiales/nuevo'));
    expect(saveAcademicSetup).toHaveBeenCalledWith('ii', ['s1', 's2']);
  });

  it('leaves onboarding through document navigation with one settings fragment', async () => {
    render(<OnboardingPage returnPath="/mi-espacio/configuracion#mi-carrera" />);
    const user = await chooseCareer();
    await user.click(screen.getByRole('button', { name: 'Guardar y entrar' }));
    await waitFor(() =>
      expect(continueAfterOnboarding).toHaveBeenCalledWith('/mi-espacio/configuracion#mi-carrera'),
    );
    expect(session.push).not.toHaveBeenCalled();
  });

  it('does not offer following unavailable catalog subjects and still saves the career', async () => {
    vi.mocked(getOnboardingCareer).mockResolvedValue({
      ...details,
      subjects: [{ ...details.subjects[0], code: null }],
      optativas: [
        { id: 'opt', name: 'Optativa del catálogo', code: null, materialCount: 0, credits: null },
      ],
    });
    render(<OnboardingPage returnPath="/" />);
    const user = await chooseCareer();
    expect(screen.getByRole('checkbox', { name: /Álgebra/ })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: /Optativa del catálogo/ })).toBeDisabled();
    expect(screen.getAllByText(/Todavía no disponible para seguir/)).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Guardar y entrar' }));
    await waitFor(() => expect(saveAcademicSetup).toHaveBeenCalledWith('ii', []));
    expect(continueAfterOnboarding).toHaveBeenCalledWith('/');
  });

  it('clears subjects when the career changes and ignores the old response', async () => {
    let resolveOld!: (data: CareerPage) => void;
    vi.mocked(getOnboardingCareer).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveOld = resolve;
      }),
    );
    render(<OnboardingPage returnPath="/" />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('radio', { name: 'Ingeniería Informática' }));
    vi.mocked(getOnboardingCareer).mockResolvedValue({
      ...details,
      subjects: [{ ...details.subjects[0], id: 'ind-sub', name: 'Procesos Industriales' }],
    });
    await user.click(screen.getByRole('radio', { name: 'Ingeniería Industrial' }));
    await screen.findByRole('checkbox', { name: /Procesos Industriales/ });
    await act(async () => resolveOld(details));
    expect(screen.queryByRole('checkbox', { name: /Álgebra/ })).toBeNull();
  });

  it('uses shared retry UI for failed catalog loads', async () => {
    vi.mocked(getInstitutions).mockRejectedValueOnce(new Error('offline'));
    render(<OnboardingPage returnPath="/" />);
    await screen.findByRole('heading', { name: 'No pudimos cargar el catálogo' });
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await screen.findByRole('radio', { name: 'Ingeniería Informática' });
  });

  it('keeps an empty faculty honest and allows completing later', async () => {
    vi.mocked(getInstitutions).mockResolvedValue([
      { ...tree[0], faculties: [{ ...tree[0].faculties[0], careers: [] }] },
    ]);
    render(<OnboardingPage returnPath="/" />);
    await screen.findByText('Todavía no hay carreras publicadas en esta facultad.');
    expect(screen.getByRole('link', { name: 'Completar después' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('button', { name: 'Guardar y entrar' })).toBeDisabled();
  });

  it('does not navigate on a partial failure and keeps selected subjects for retry', async () => {
    vi.mocked(saveAcademicSetup).mockRejectedValueOnce(
      new Error('Tu carrera quedó guardada, pero faltan materias.'),
    );
    render(<OnboardingPage returnPath="/" />);
    const user = await chooseCareer();
    await user.click(screen.getByRole('checkbox', { name: /Álgebra/ }));
    await user.click(screen.getByRole('button', { name: 'Guardar y entrar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/carrera quedó guardada/);
    expect(continueAfterOnboarding).not.toHaveBeenCalled();
    expect(screen.getByRole('checkbox', { name: /Álgebra/ })).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Guardar y entrar' }));
    await waitFor(() => expect(continueAfterOnboarding).toHaveBeenCalledWith('/'));
  });
});
