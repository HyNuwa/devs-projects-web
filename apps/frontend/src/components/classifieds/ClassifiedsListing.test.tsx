import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { useUbicacionStore } from '@/stores/ubicacionStore';

import { ClassifiedsListing } from './ClassifiedsListing';

const nav = vi.hoisted(() => ({ params: new URLSearchParams(), push: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push }),
  useSearchParams: () => nav.params,
}));
vi.mock('@/lib/api', () => ({ api: { get: vi.fn() } }));

const filteredUrl = 'tab=tutoring&facultyId=engineering&subjectId=algebra';
const institutions = [
  {
    shortName: 'UNJU',
    faculties: [
      { id: 'engineering', name: 'Ingeniería' },
      { id: 'humanities', name: 'Humanidades' },
    ],
  },
];
const subjects = [
  { id: 'algebra', name: 'Álgebra', code: 'ALG' },
  { id: 'physics', name: 'Física', code: null },
];

function mockEmptyResponses() {
  vi.mocked(api.get).mockImplementation(async (path: string) => {
    if (path === '/institutions') return { data: [] };
    if (path === '/subjects') return { data: [] };
    if (path === '/classifieds') return { data: { items: [], nextOffset: null } };
    throw new Error(`Unexpected request: ${path}`);
  });
}

function delayCatalogs() {
  const faculties = Promise.withResolvers<{ data: typeof institutions }>();
  const materias = Promise.withResolvers<{ data: typeof subjects }>();
  vi.mocked(api.get).mockImplementation(async (path: string) => {
    if (path === '/institutions') return faculties.promise;
    if (path === '/subjects') return materias.promise;
    if (path === '/classifieds') return { data: { items: [], nextOffset: null } };
    throw new Error(`Unexpected request: ${path}`);
  });
  return async () => {
    await act(async () => {
      faculties.resolve({ data: institutions });
      materias.resolve({ data: subjects });
    });
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  nav.params = new URLSearchParams(filteredUrl);
  useAuthStore.setState({ user: null, isLoading: false });
  useUbicacionStore.setState({ ubicacion: null, ready: true });
});

afterEach(cleanup);

function mockFailedNoticeList() {
  const recovery = Promise.withResolvers<{ data: { items: []; nextOffset: null } }>();
  const list = vi
    .fn()
    .mockRejectedValueOnce(new Error('Unavailable'))
    .mockReturnValue(recovery.promise);
  vi.mocked(api.get).mockImplementation(async (path, config) => {
    if (path === '/classifieds') return list(config?.params);
    if (path === '/institutions') return { data: institutions };
    if (path === '/subjects') return { data: subjects };
    throw new Error(`Unexpected request: ${path}`);
  });
  const recover = () => recovery.resolve({ data: { items: [], nextOffset: null } });
  return { list, recover };
}

it('retries the failed notice list in place without applying draft filters or reloading catalogs', async () => {
  const { list, recover } = mockFailedNoticeList();
  render(<ClassifiedsListing />);

  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent('No pudimos cargar los avisos.');
  expect(alert).toHaveAttribute('data-slot', 'state-panel');
  expect(alert).toHaveAttribute('data-status', 'error');
  const search = screen.getByLabelText('Buscar avisos');
  await userEvent.type(search, 'borrador');
  await userEvent.click(screen.getByRole('button', { name: 'Volver a cargar avisos' }));

  expect(screen.getByRole('status')).toHaveTextContent('Cargando avisos…');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(list.mock.calls).toEqual([
    [new URLSearchParams(filteredUrl)],
    [new URLSearchParams(filteredUrl)],
  ]);
  expect(api.get).toHaveBeenCalledTimes(4);
  expect(nav.push).not.toHaveBeenCalled();

  recover();
  expect(await screen.findByText('No hay avisos con estos filtros.')).toBeInTheDocument();
  expect(search).toHaveValue('borrador');
});

it.each([filteredUrl, 'subjectId=algebra&facultyId=engineering&tab=tutoring'])(
  'refetches the failed notice list when applying unchanged filters (%s)',
  async (url) => {
    nav.params = new URLSearchParams(url);
    const { list, recover } = mockFailedNoticeList();
    render(<ClassifiedsListing />);

    await screen.findByRole('alert');
    await userEvent.click(screen.getByRole('button', { name: 'Aplicar filtros' }));

    expect(list.mock.calls).toEqual([[new URLSearchParams(url)], [new URLSearchParams(url)]]);
    expect(nav.push).not.toHaveBeenCalled();

    recover();
    expect(await screen.findByText('No hay avisos con estos filtros.')).toBeInTheDocument();
  },
);

it.each(['', 'tab=items'])(
  'loads subjects only after entering the tutoring tab from "%s"',
  async (query) => {
    const loadCatalogs = delayCatalogs();
    nav.params = new URLSearchParams(query);
    const { rerender } = render(<ClassifiedsListing />);

    await screen.findByText('No hay avisos con estos filtros.');
    expect(screen.queryByLabelText('Materia')).not.toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalledWith('/subjects');

    nav.params = new URLSearchParams('tab=tutoring');
    rerender(<ClassifiedsListing />);
    await loadCatalogs();
    expect(api.get).toHaveBeenCalledWith('/subjects');
    await userEvent.selectOptions(screen.getByLabelText('Materia'), 'algebra');
    expect(screen.getByLabelText('Materia')).toHaveDisplayValue('Álgebra · ALG');
  },
);

it('submits the URL filters even before the catalogs arrive', async () => {
  delayCatalogs();
  render(<ClassifiedsListing />);

  await screen.findByText('No hay avisos con estos filtros.');
  expect(api.get).toHaveBeenCalledWith('/classifieds', {
    params: new URLSearchParams(filteredUrl),
  });
  await userEvent.click(screen.getByRole('button', { name: 'Aplicar filtros' }));

  expect(nav.push).toHaveBeenCalledWith(`/clasificados?${filteredUrl}`);
});

it('shows the selected catalog labels when delayed options arrive', async () => {
  const loadCatalogs = delayCatalogs();
  render(<ClassifiedsListing />);

  await loadCatalogs();

  expect(screen.getByLabelText('Facultad')).toHaveDisplayValue('Ingeniería · UNJU');
  expect(screen.getByLabelText('Materia')).toHaveDisplayValue('Álgebra · ALG');
  await userEvent.click(screen.getByRole('button', { name: 'Aplicar filtros' }));
  expect(nav.push).toHaveBeenCalledWith(`/clasificados?${filteredUrl}`);
});

it('keeps edits made while loading and restores selection on back and forward', async () => {
  const loadCatalogs = delayCatalogs();
  const { rerender } = render(<ClassifiedsListing />);

  await userEvent.selectOptions(screen.getByLabelText('Facultad'), '');
  await loadCatalogs();
  expect(screen.getByLabelText('Facultad')).toHaveValue('');
  await userEvent.selectOptions(screen.getByLabelText('Materia'), 'physics');
  await userEvent.click(screen.getByRole('button', { name: 'Aplicar filtros' }));
  expect(nav.push).toHaveBeenCalledWith('/clasificados?tab=tutoring&subjectId=physics');

  const nextUrl = 'tab=tutoring&subjectId=physics';
  for (const [query, faculty, subject] of [
    [nextUrl, '', 'physics'],
    [filteredUrl, 'engineering', 'algebra'],
    [nextUrl, '', 'physics'],
  ]) {
    nav.params = new URLSearchParams(query);
    rerender(<ClassifiedsListing />);
    expect(screen.getByLabelText('Facultad')).toHaveValue(faculty);
    expect(screen.getByLabelText('Materia')).toHaveValue(subject);
  }
});

it('recovers faculty and subject filters independently without clearing the current filters', async () => {
  let failFaculties = true;
  nav.params = new URLSearchParams(`${filteredUrl}&q=apuntes`);
  let failSubjects = true;
  const get = vi.mocked(api.get).mockImplementation(async (path) => {
    if (path === '/institutions') {
      if (failFaculties) throw new Error('Unavailable');
      return { data: institutions };
    }
    if (path === '/subjects') {
      if (failSubjects) throw new Error('Unavailable');
      return { data: subjects };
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
  expect(await screen.findByRole('option', { name: 'Ingeniería · UNJU' })).toBeInTheDocument();
  expect(screen.getByLabelText('Facultad')).toHaveValue('engineering');
  expect(screen.getByText('No pudimos cargar las materias.')).toBeInTheDocument();
  expect(get.mock.calls.filter(([path]) => path === '/subjects')).toHaveLength(1);
  expect(nav.push).not.toHaveBeenCalled();

  await userEvent.click(screen.getByRole('button', { name: 'Aplicar filtros' }));
  expect(new URLSearchParams(nav.push.mock.lastCall?.[0].split('?')[1]).get('subjectId')).toBe(
    'algebra',
  );
  nav.push.mockClear();

  failSubjects = false;
  await userEvent.click(screen.getByRole('button', { name: 'Volver a cargar materias' }));
  expect(await screen.findByRole('option', { name: 'Álgebra · ALG' })).toBeInTheDocument();
  expect(screen.getByLabelText('Materia')).toHaveValue('algebra');
  expect(search).toHaveValue('apuntes de álgebra');
  expect(get.mock.calls.filter(([path]) => path === '/institutions')).toHaveLength(2);
  expect(nav.push).not.toHaveBeenCalled();
});

it('lets visitors clear an active filter while its catalog is unavailable', async () => {
  nav.params = new URLSearchParams(`${filteredUrl}&q=apuntes`);
  let failSubjects = true;
  vi.mocked(api.get).mockImplementation(async (path) => {
    if (path === '/institutions' || (path === '/subjects' && failSubjects)) {
      throw new Error('Unavailable');
    }
    if (path === '/subjects') return { data: subjects };
    return { data: { items: [], nextOffset: null } };
  });
  render(<ClassifiedsListing />);
  await screen.findByText('No pudimos cargar las facultades.');
  await screen.findByText('No pudimos cargar las materias.');

  const subject = screen.getByRole('combobox', { name: 'Materia' });
  expect(subject).toHaveValue('algebra');
  await userEvent.selectOptions(subject, '');
  expect(nav.push).not.toHaveBeenCalled();

  const applyFilters = screen.getByRole('button', { name: 'Aplicar filtros' });
  await userEvent.click(applyFilters);
  expect(
    new URLSearchParams(nav.push.mock.lastCall?.[0].split('?')[1]).get('subjectId'),
  ).toBeNull();

  failSubjects = false;
  await userEvent.click(screen.getByRole('button', { name: 'Volver a cargar materias' }));
  expect(await screen.findByRole('option', { name: 'Álgebra · ALG' })).toBeInTheDocument();
  expect(subject).toHaveValue('');
  await userEvent.click(applyFilters);

  const applied = new URLSearchParams(nav.push.mock.lastCall?.[0].split('?')[1]);
  expect(applied.get('subjectId')).toBeNull();
  expect(applied.get('facultyId')).toBe('engineering');
  expect(applied.get('q')).toBe('apuntes');
});

it('links "Ver todos los avisos" directly to the public listing when signed out on saved view', () => {
  mockEmptyResponses();
  nav.params = new URLSearchParams('saved=true');
  render(<ClassifiedsListing />);

  expect(screen.getByRole('link', { name: 'Ver todos los avisos' })).toHaveAttribute(
    'href',
    '/clasificados',
  );
  expect(screen.getByRole('link', { name: 'Ingresá para ver tus guardados' })).toHaveAttribute(
    'href',
    '/auth/login?redirect=%2Fclasificados%3Fsaved%3Dtrue',
  );
  expect(api.get).not.toHaveBeenCalledWith('/classifieds', expect.anything());
});

it('preserves active filters and drops saved/offset when exiting saved view while signed out', () => {
  mockEmptyResponses();
  nav.params = new URLSearchParams('saved=true&tab=items&q=libro&offset=24');
  render(<ClassifiedsListing />);

  expect(screen.getByRole('link', { name: 'Ver todos los avisos' })).toHaveAttribute(
    'href',
    '/clasificados?tab=items&q=libro',
  );
});

it('still requires login when entering Guardados while signed out', () => {
  mockEmptyResponses();
  nav.params = new URLSearchParams('tab=items&offset=24');
  render(<ClassifiedsListing />);

  expect(screen.getByRole('link', { name: 'Guardados' })).toHaveAttribute(
    'href',
    '/auth/login?redirect=%2Fclasificados%3Ftab%3Ditems%26saved%3Dtrue',
  );
});

it('toggles between Guardados and Ver todos los avisos without login redirect when signed in', () => {
  mockEmptyResponses();
  useAuthStore.setState({ user: { id: 'viewer-1' } as never, isLoading: false });
  nav.params = new URLSearchParams('');
  const { rerender } = render(<ClassifiedsListing />);

  expect(screen.getByRole('link', { name: 'Guardados' })).toHaveAttribute(
    'href',
    '/clasificados?saved=true',
  );

  nav.params = new URLSearchParams('saved=true');
  rerender(<ClassifiedsListing />);

  expect(screen.getByRole('link', { name: 'Ver todos los avisos' })).toHaveAttribute(
    'href',
    '/clasificados',
  );
});
