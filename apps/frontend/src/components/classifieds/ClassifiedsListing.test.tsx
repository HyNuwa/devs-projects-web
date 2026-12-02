import { api } from '@/lib/api';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { ClassifiedsListing } from './ClassifiedsListing';

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  useSearchParams: () =>
    new URLSearchParams('tab=tutoring&facultyId=fi&subjectId=algebra&q=apuntes'),
}));
vi.mock('@/stores/authStore', () => ({
  useAuthStore: (select: (state: { isLoading: boolean }) => unknown) =>
    select({ isLoading: false }),
}));
vi.mock('@/stores/ubicacionStore', () => ({
  useUbicacionStore: (select: (state: { ready: boolean }) => unknown) => select({ ready: true }),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  push.mockClear();
});

it('recovers faculty and subject filters independently without clearing the current filters', async () => {
  let failFaculties = true;
  let failSubjects = true;
  const get = vi.spyOn(api, 'get').mockImplementation(async (path) => {
    if (path === '/institutions') {
      if (failFaculties) throw new Error('Unavailable');
      return { data: [{ shortName: 'UNJu', faculties: [{ id: 'fi', name: 'Ingeniería' }] }] };
    }
    if (path === '/subjects') {
      if (failSubjects) throw new Error('Unavailable');
      return { data: [{ id: 'algebra', name: 'Álgebra', code: 'A1' }] };
    }
    return { data: { items: [], nextOffset: null } };
  });

  render(<ClassifiedsListing />);
  expect.soft(screen.queryByText('Cargando facultades…')).toBeInTheDocument();
  expect.soft(screen.queryByText('Cargando materias…')).toBeInTheDocument();
  expect(await screen.findByText('No pudimos cargar las facultades.')).toBeInTheDocument();
  expect(await screen.findByText('No pudimos cargar las materias.')).toBeInTheDocument();

  const search = screen.getByLabelText('Buscar avisos');
  await userEvent.type(search, ' de álgebra');
  failFaculties = false;
  await userEvent.click(screen.getByRole('button', { name: 'Volver a cargar facultades' }));
  expect(await screen.findByRole('option', { name: 'Ingeniería · UNJu' })).toBeInTheDocument();
  expect(screen.getByLabelText('Facultad')).toHaveValue('fi');
  expect(screen.getByText('No pudimos cargar las materias.')).toBeInTheDocument();
  expect(get.mock.calls.filter(([path]) => path === '/subjects')).toHaveLength(1);
  expect(push).not.toHaveBeenCalled();

  await userEvent.click(screen.getByRole('button', { name: 'Aplicar filtros' }));
  expect(new URLSearchParams(push.mock.lastCall?.[0].split('?')[1]).get('subjectId')).toBe(
    'algebra',
  );
  push.mockClear();

  failSubjects = false;
  await userEvent.click(screen.getByRole('button', { name: 'Volver a cargar materias' }));
  expect(await screen.findByRole('option', { name: 'Álgebra · A1' })).toBeInTheDocument();
  expect(screen.getByLabelText('Materia')).toHaveValue('algebra');
  expect(search).toHaveValue('apuntes de álgebra');
  expect(get.mock.calls.filter(([path]) => path === '/institutions')).toHaveLength(2);
  expect(push).not.toHaveBeenCalled();
});

it('lets visitors clear an active filter while its catalog is unavailable', async () => {
  let failSubjects = true;
  vi.spyOn(api, 'get').mockImplementation(async (path) => {
    if (path === '/institutions' || (path === '/subjects' && failSubjects)) {
      throw new Error('Unavailable');
    }
    if (path === '/subjects') return { data: [{ id: 'algebra', name: 'Álgebra', code: 'A1' }] };
    return { data: { items: [], nextOffset: null } };
  });
  render(<ClassifiedsListing />);
  await screen.findByText('No pudimos cargar las facultades.');
  await screen.findByText('No pudimos cargar las materias.');

  const subject = screen.getByRole('combobox', { name: 'Materia' });
  expect(subject).toHaveValue('algebra');
  await userEvent.selectOptions(subject, '');
  expect(push).not.toHaveBeenCalled();

  const applyFilters = screen.getByRole('button', { name: 'Aplicar filtros' });
  await userEvent.click(applyFilters);
  expect(new URLSearchParams(push.mock.lastCall?.[0].split('?')[1]).get('subjectId')).toBeNull();

  failSubjects = false;
  await userEvent.click(screen.getByRole('button', { name: 'Volver a cargar materias' }));
  expect(await screen.findByRole('option', { name: 'Álgebra · A1' })).toBeInTheDocument();
  expect(subject).toHaveValue('');
  await userEvent.click(applyFilters);

  const applied = new URLSearchParams(push.mock.lastCall?.[0].split('?')[1]);
  expect(applied.get('subjectId')).toBeNull();
  expect(applied.get('facultyId')).toBe('fi');
  expect(applied.get('q')).toBe('apuntes');
});
