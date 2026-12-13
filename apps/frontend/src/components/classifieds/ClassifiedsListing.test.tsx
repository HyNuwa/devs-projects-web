import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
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

it('restores the URL tag when going back after applying a different tag', async () => {
  nav.params = new URLSearchParams('tab=tutoring&tag=limites');
  mockEmptyResponses();
  const get = vi.mocked(api.get).getMockImplementation()!;
  vi.mocked(api.get).mockImplementation((path, config) =>
    path === '/tags'
      ? Promise.resolve({ data: [{ key: 'calculo', label: 'cálculo' }] })
      : get(path, config),
  );
  const { rerender } = render(<ClassifiedsListing />);
  const user = userEvent.setup();
  const tag = screen.getByRole('combobox', { name: 'Etiqueta' });
  await user.clear(tag);
  await user.type(tag, 'cal');
  await screen.findByRole('option', { name: '#cálculo' });
  await user.keyboard('{ArrowDown}{Enter}');
  await user.click(screen.getByRole('button', { name: 'Aplicar filtros' }));
  expect(nav.push).toHaveBeenCalledWith('/clasificados?tab=tutoring&tag=calculo');

  nav.params = new URLSearchParams('tab=tutoring&tag=calculo');
  rerender(<ClassifiedsListing />);
  nav.params = new URLSearchParams('tab=tutoring&tag=limites');
  rerender(<ClassifiedsListing />);
  expect(screen.getByRole('combobox', { name: 'Etiqueta' })).toHaveValue('#limites');
});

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

it('keeps Compra y venta filters closed by default and hides the retired choices', async () => {
  nav.params = new URLSearchParams('tab=items');
  mockEmptyResponses();
  render(<ClassifiedsListing />);
  expect(screen.queryByRole('button', { name: 'Aplicar filtros' })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Electrónica' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Mostrar filtros' }));
  expect(screen.getByRole('button', { name: 'Aplicar filtros' })).toBeVisible();
  expect(screen.queryByLabelText('Etiqueta')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Facultad')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Ocultar filtros' }));
  expect(screen.queryByRole('button', { name: 'Aplicar filtros' })).not.toBeInTheDocument();
});

it('uses Enter to choose a match, but does not submit unmatched filter text', async () => {
  const loadCatalogs = delayCatalogs();
  const user = userEvent.setup();
  render(<ClassifiedsListing />);
  await loadCatalogs();
  const subject = screen.getByRole('combobox', { name: 'Materia' });

  await user.click(subject);
  await user.keyboard('{Control>}a{/Control}inexistente{Enter}');
  expect(nav.push).not.toHaveBeenCalled();
  expect(subject).toHaveValue('inexistente');

  await user.keyboard('{Control>}a{/Control}fisica{Enter}');
  expect(nav.push).not.toHaveBeenCalled();
  expect(subject).toHaveValue('Física');
  await user.click(screen.getByRole('button', { name: 'Aplicar filtros' }));
  expect(new URLSearchParams(nav.push.mock.lastCall?.[0].split('?')[1]).get('subjectId')).toBe(
    'physics',
  );
});

it.each([
  ['keeps an unchanged tag', 'tab=tutoring&tag=limites', '', 'limites'],
  [
    'matches the normalized tag over a more popular prefix',
    'tab=tutoring',
    '#Límite lateral',
    'limite-lateral',
  ],
  [
    'keeps the selection after typing a non-exact prefix',
    'tab=tutoring&tag=limites',
    'limite',
    'limites',
  ],
])('%s on Enter', async (_name, url, draft, expected) => {
  nav.params = new URLSearchParams(url);
  mockEmptyResponses();
  const get = vi.mocked(api.get).getMockImplementation()!;
  vi.mocked(api.get).mockImplementation((path, config) =>
    path === '/tags'
      ? Promise.resolve({
          data: [
            { key: 'limite-lateral-extra', label: 'límite-lateral-extra' },
            { key: 'limite-lateral', label: 'límite-lateral' },
            { key: 'limites', label: 'límites' },
          ],
        })
      : get(path, config),
  );
  render(<ClassifiedsListing />);
  if (!nav.params.has('tag')) {
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar filtros' }));
  }
  const user = userEvent.setup();
  const tag = screen.getByRole('combobox', { name: 'Etiqueta' });
  await user.click(tag);
  if (draft) await user.keyboard(`{Control>}a{/Control}${draft}`);
  await screen.findByRole('option', { name: '#límite-lateral-extra' });
  await user.keyboard('{Enter}');
  expect(nav.push).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Aplicar filtros' }));
  expect(new URLSearchParams(nav.push.mock.lastCall?.[0].split('?')[1]).get('tag')).toBe(expected);
});

it.each(['', 'tab=items&'])('makes URL-only filters individually removable (%s)', async (tab) => {
  const loadCatalogs = delayCatalogs();
  nav.params = new URLSearchParams(`${tab}tag=calculo&facultyId=engineering&q=libro&offset=24`);
  render(<ClassifiedsListing />);
  await loadCatalogs();
  await userEvent.click(screen.getByRole('button', { name: 'Ocultar filtros' }));
  expect(screen.getByRole('link', { name: 'Quitar #calculo' })).toHaveAttribute(
    'href',
    `/clasificados?${tab}facultyId=engineering&q=libro`,
  );
  expect(screen.getByRole('link', { name: 'Quitar facultad: Ingeniería · UNJU' })).toHaveAttribute(
    'href',
    `/clasificados?${tab}tag=calculo&q=libro`,
  );
});

it('associates reserved catalog feedback with the control while loading and after recovery', async () => {
  const resolve = delayCatalogs();
  const { container } = render(<ClassifiedsListing />);
  for (const name of ['facultyId', 'subjectId']) {
    const select = container.querySelector(`#classifieds-${name}`)!;
    expect(select).toHaveAttribute('aria-describedby', `classifieds-${name}-feedback`);
    expect(container.querySelector(`#classifieds-${name}-feedback`)).toHaveClass('min-h-5');
  }
  expect(screen.getByText('Cargando facultades…')).toBeInTheDocument();
  await resolve();
  expect(screen.queryByText('Cargando facultades…')).not.toBeInTheDocument();
  expect(container.querySelector('#classifieds-facultyId-feedback')).toBeEmptyDOMElement();
  expect(container.querySelector('#classifieds-facultyId-feedback')).toHaveClass('min-h-5');
});

it('gives a filtered empty a primary filter reset and a real secondary publishing action', async () => {
  nav.params = new URLSearchParams('q=libro');
  mockEmptyResponses();
  render(<ClassifiedsListing />);
  const empty = (await screen.findByText('No hay avisos con estos filtros.')).closest('section')!;
  expect(within(empty).getByRole('link', { name: 'Quitar filtros' })).toHaveAttribute(
    'href',
    '/clasificados',
  );
  expect(within(empty).getByRole('link', { name: 'Publicar algo' }).getAttribute('href')).toContain(
    '/auth/login?redirect=',
  );
});

it('does not offer a meaningless filter reset when no filters are applied', async () => {
  nav.params = new URLSearchParams();
  mockEmptyResponses();
  render(<ClassifiedsListing />);
  const empty = (await screen.findByText('No hay avisos con estos filtros.')).closest('section')!;
  expect(within(empty).queryByRole('link', { name: 'Quitar filtros' })).not.toBeInTheDocument();
  expect(within(empty).getByRole('link', { name: 'Publicar algo' })).toHaveClass('bg-primary');
});

it.each(['tab=tutoring', 'tab=tutoring&offset=24&utm_source=campus'])(
  'does not treat view, pagination, or unrelated URL parameters as filters (%s)',
  async (query) => {
    nav.params = new URLSearchParams(query);
    mockEmptyResponses();
    render(<ClassifiedsListing />);

    const empty = (await screen.findByText('No hay avisos con estos filtros.')).closest('section')!;
    expect(within(empty).queryByRole('link', { name: 'Quitar filtros' })).not.toBeInTheDocument();
    expect(within(empty).getByRole('link', { name: 'Publicar algo' })).toHaveClass('bg-primary');
    expect(screen.getByRole('link', { name: 'Tutorías' })).toHaveAttribute('aria-current', 'true');
  },
);

it('clears empty tutoring results without leaving the tutoring tab', async () => {
  nav.params = new URLSearchParams('tab=tutoring&intent=OFFER_TUTORING&q=álgebra&offset=24');
  mockEmptyResponses();
  render(<ClassifiedsListing />);

  const empty = (await screen.findByText('No hay avisos con estos filtros.')).closest('section')!;
  expect(within(empty).getByRole('link', { name: 'Quitar filtros' })).toHaveAttribute(
    'href',
    '/clasificados?tab=tutoring',
  );
});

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
  expect(vi.mocked(api.get).mock.calls.filter(([path]) => path !== '/tags')).toHaveLength(4);
  expect(vi.mocked(api.get).mock.calls.filter(([path]) => path === '/tags')).toHaveLength(0);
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
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar filtros' }));
    await userEvent.type(screen.getByLabelText('Materia'), 'algebra');
    await userEvent.click(screen.getByRole('option', { name: 'Álgebra · ALG' }));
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

  await userEvent.clear(screen.getByLabelText('Facultad'));
  await loadCatalogs();
  expect(screen.getByLabelText('Facultad')).toHaveValue('');
  await userEvent.clear(screen.getByLabelText('Materia'));
  await userEvent.type(screen.getByLabelText('Materia'), 'fisica');
  await userEvent.click(screen.getByRole('option', { name: 'Física' }));
  await userEvent.click(screen.getByRole('button', { name: 'Aplicar filtros' }));
  expect(nav.push).toHaveBeenCalledWith('/clasificados?tab=tutoring&subjectId=physics');

  const nextUrl = 'tab=tutoring&subjectId=physics';
  for (const [query, faculty, subject] of [
    [nextUrl, '', 'Física'],
    [filteredUrl, 'Ingeniería · UNJU', 'Álgebra · ALG'],
    [nextUrl, '', 'Física'],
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
  expect(await screen.findByDisplayValue('Ingeniería · UNJU')).toBeInTheDocument();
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
  expect(await screen.findByDisplayValue('Álgebra · ALG')).toBeInTheDocument();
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
  expect(subject).toHaveValue('Materia seleccionada');
  await userEvent.clear(subject);
  expect(nav.push).not.toHaveBeenCalled();

  const applyFilters = screen.getByRole('button', { name: 'Aplicar filtros' });
  await userEvent.click(applyFilters);
  expect(
    new URLSearchParams(nav.push.mock.lastCall?.[0].split('?')[1]).get('subjectId'),
  ).toBeNull();

  failSubjects = false;
  await userEvent.click(screen.getByRole('button', { name: 'Volver a cargar materias' }));
  await userEvent.click(subject);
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

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
const baseNotice = {
  description: 'Muy buen estado.',
  category: null,
  condition: null,
  delivery: null,
  modality: null,
  schedule: null,
  price: null,
  priceMode: null,
  facultyId: 'engineering',
  faculty: { id: 'engineering', shortName: 'FI' },
  authorId: 'author-1',
  author: { username: 'camila', displayName: 'Camila R.', avatarUrl: null },
  subjects: [],
  photos: [],
  saved: false,
  expiresAt: '2027-01-01T00:00:00.000Z',
  status: 'PUBLISHED',
  availability: 'ACTIVE',
  reviewReason: null,
};

function mockNotices(items: Record<string, unknown>[]) {
  vi.mocked(api.get).mockImplementation(async (path: string) => {
    if (path === '/institutions') return { data: institutions };
    if (path === '/subjects') return { data: subjects };
    if (path === '/classifieds') return { data: { items, nextOffset: null } };
    throw new Error(`Unexpected request: ${path}`);
  });
}

it('keeps the floating publish shortcut out of expanded filters and restores it when closed', async () => {
  nav.params = new URLSearchParams();
  mockNotices([
    {
      ...baseNotice,
      id: 'book',
      title: 'Libro de Cálculo',
      intent: 'SELL',
      createdAt: hoursAgo(2),
    },
  ]);
  render(<ClassifiedsListing />);
  const shortcut = await screen.findByRole('link', { name: 'Publicar' });
  expect(shortcut).toHaveAttribute('href', '/auth/login?redirect=%2Fclasificados%2Fnuevo');
  await userEvent.click(screen.getByRole('button', { name: 'Mostrar filtros' }));
  expect(screen.queryByRole('link', { name: 'Publicar' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Ocultar filtros' }));
  expect(screen.getByRole('link', { name: 'Publicar' })).toBeInTheDocument();
});

it('links each category chip to the URL with only that filter changed and no offset', () => {
  mockEmptyResponses();
  nav.params = new URLSearchParams('tab=items&q=libro&category=BOOKS&offset=24');
  render(<ClassifiedsListing />);

  const chips = screen.getByRole('navigation', { name: 'Categorías' });
  const calculators = within(chips).getByRole('link', { name: 'Calculadoras' });
  expect(calculators).toHaveAttribute(
    'href',
    '/clasificados?tab=items&q=libro&category=CALCULATORS',
  );
  expect(within(chips).getByRole('link', { name: 'Libros' })).toHaveAttribute(
    'aria-current',
    'true',
  );
  expect(within(chips).getByRole('link', { name: 'Todas' })).toHaveAttribute(
    'href',
    '/clasificados?tab=items&q=libro',
  );
});

it('offers intent chips instead of categories in Tutorías', () => {
  mockEmptyResponses();
  nav.params = new URLSearchParams('tab=tutoring&intent=SEEK_TUTORING');
  render(<ClassifiedsListing />);

  expect(screen.queryByRole('navigation', { name: 'Categorías' })).not.toBeInTheDocument();
  const chips = screen.getByRole('navigation', { name: 'Tipo de tutoría' });
  expect(within(chips).getByRole('link', { name: 'Busco tutor' })).toHaveAttribute(
    'aria-current',
    'true',
  );
  expect(within(chips).getByRole('link', { name: 'Ofrezco tutoría' })).toHaveAttribute(
    'href',
    '/clasificados?tab=tutoring&intent=OFFER_TUTORING',
  );
  expect(screen.getByRole('heading', { name: 'Cómo funcionan las tutorías' })).toBeInTheDocument();
});

it('searches from the hero together with the active filters', async () => {
  mockEmptyResponses();
  nav.params = new URLSearchParams('tab=items&category=BOOKS');
  render(<ClassifiedsListing />);

  await userEvent.type(screen.getByRole('searchbox', { name: 'Buscar avisos' }), 'stewart');
  await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));

  expect(nav.push).toHaveBeenCalledWith('/clasificados?tab=items&q=stewart&category=BOOKS');
});

it('shows compact item cards with the intent chip and real publication time', async () => {
  mockNotices([
    {
      ...baseNotice,
      id: 'calc',
      title: 'Calculadora Casio fx-991',
      intent: 'SELL',
      category: 'CALCULATORS',
      price: 35000,
      priceMode: 'FIXED',
      createdAt: hoursAgo(2),
    },
  ]);
  nav.params = new URLSearchParams('');
  render(<ClassifiedsListing />);

  const card = (await screen.findByRole('heading', { name: 'Calculadora Casio fx-991' })).closest(
    'article',
  )!;
  expect(within(card).getByText('Vendo')).toBeInTheDocument();
  expect(within(card).getByText('Calculadoras')).toBeInTheDocument();
  expect(within(card).getByText(/hace 2 horas/)).toBeInTheDocument();
  expect(within(card).getByRole('link', { name: /Ver publicación/ })).toHaveAttribute(
    'href',
    '/clasificados/calc',
  );
  expect(screen.getByRole('heading', { name: 'Entre estudiantes, mejor.' })).toBeInTheDocument();
});

it('shows tutor cards with author, materias and modality but no ratings or contact', async () => {
  mockNotices([
    {
      ...baseNotice,
      id: 'tutor',
      title: 'Análisis Matemático I',
      intent: 'OFFER_TUTORING',
      modality: 'HYBRID',
      schedule: 'Tardes, lunes y miércoles',
      price: 3000,
      priceMode: 'FIXED',
      subjects: [{ subject: { id: 'am1', name: 'Análisis Matemático I' } }],
      createdAt: hoursAgo(5),
    },
  ]);
  nav.params = new URLSearchParams('tab=tutoring');
  render(<ClassifiedsListing />);

  const card = (await screen.findByRole('heading', { name: 'Análisis Matemático I' })).closest(
    'article',
  )!;
  expect(within(card).getByText('Camila R.')).toBeInTheDocument();
  expect(within(card).getByText('Mixta')).toBeInTheDocument();
  expect(within(card).getByText('Tardes, lunes y miércoles')).toBeInTheDocument();
  expect(within(card).getByRole('link', { name: /Ver ficha/ })).toHaveAttribute(
    'href',
    '/clasificados/tutor',
  );
  expect(card).not.toHaveTextContent(/opini|estrella|valorad|WhatsApp|Telegram/i);
});

it('sends signed-out visitors to login for «Ver mis publicaciones»', () => {
  mockEmptyResponses();
  nav.params = new URLSearchParams('');
  render(<ClassifiedsListing />);

  expect(screen.getByRole('link', { name: 'Ver mis publicaciones' })).toHaveAttribute(
    'href',
    '/auth/login?redirect=%2Fprofile%2Fme',
  );
});

it.each([
  ['1e3', '1000'],
  ['1.5e3', '1500'],
  ['00000000001', '1'],
  ['1000.0', '1000'],
])('normalizes %s in Precio máximo to %s when applying filters', async (raw, expected) => {
  mockEmptyResponses();
  nav.params = new URLSearchParams('');
  const user = userEvent.setup();
  render(<ClassifiedsListing />);

  await user.click(screen.getByRole('button', { name: 'Mostrar filtros' }));
  const input = screen.getByLabelText<HTMLInputElement>('Precio máximo');
  fireEvent.change(input, { target: { value: raw } });
  expect(input.value).toBe(raw);
  await user.click(screen.getByRole('button', { name: 'Aplicar filtros' }));

  expect(nav.push).toHaveBeenCalledWith(`/clasificados?maxPrice=${expected}`);
});

it('normalizes an existing maxPrice query param before requesting /classifieds', async () => {
  mockEmptyResponses();
  nav.params = new URLSearchParams('maxPrice=1e3');
  render(<ClassifiedsListing />);

  await vi.waitFor(() => {
    expect(api.get).toHaveBeenCalledWith(
      '/classifieds',
      expect.objectContaining({
        params: expect.any(URLSearchParams),
      }),
    );
  });

  const call = vi.mocked(api.get).mock.calls.find(([path]) => path === '/classifieds');
  const sentParams = (call?.[1] as { params: URLSearchParams }).params;
  expect(sentParams.get('maxPrice')).toBe('1000');
});

it('keeps a normalized maxPrice from the URL in the input when searching', async () => {
  mockEmptyResponses();
  nav.params = new URLSearchParams('maxPrice=+1000');
  const user = userEvent.setup();
  render(<ClassifiedsListing />);

  expect(screen.getByLabelText<HTMLInputElement>('Precio máximo')).toHaveValue(1000);
  await user.type(screen.getByRole('searchbox', { name: 'Buscar avisos' }), 'libro');
  await user.click(screen.getByRole('button', { name: 'Buscar' }));

  expect(nav.push).toHaveBeenCalledWith('/clasificados?q=libro&maxPrice=1000');
});
